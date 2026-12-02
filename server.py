import base64
import hashlib
import hmac
import json
import mimetypes
import os
import secrets
import sqlite3
import time
from contextlib import closing
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT / "public"
DATA = Path(os.getenv("QUAD_DATA", ROOT / "data"))
CIRCLES = ["Campus Life", "Study Hall", "Creative Corner", "Campus Events"]
PEOPLE = [
    ("Maya Chen", "mayachen", "maya", "Architecture", "Always looking for a new angle on campus."),
    ("Leo Santos", "leosantos", "leo", "Computer Science", "Code, coffee, and occasionally a full night of sleep."),
    ("Nina Patel", "ninap", "nina", "Fine Arts", "Sketchbook in one hand, coffee in the other."),
    ("Jordan Reyes", "jreyes", "jordan", "Campus Radio", "On the air and around the quad."),
    ("Ava Williams", "avaw", "ava", "Film Studies", "Collecting stories between classes."),
    ("Sam Rivera", "samrivera", "sam", "Engineering", "Making things with friends."),
    ("Kai Morgan", "kaim", "kai", "Music", "Find me in the practice room."),
]
def connect():
    db = sqlite3.connect(DATA / "quad.sqlite3", timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys=ON")
    return db

def initialize():
    DATA.mkdir(exist_ok=True, parents=True)
    with closing(connect()) as db, db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT,handle TEXT UNIQUE COLLATE NOCASE,avatar TEXT,major TEXT,bio TEXT,password TEXT,guest INTEGER DEFAULT 0);
        CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users);
        CREATE TABLE IF NOT EXISTS posts(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,body TEXT,circle TEXT,image TEXT,location TEXT,created INTEGER);
        CREATE TABLE IF NOT EXISTS reactions(uid INTEGER REFERENCES users,pid INTEGER REFERENCES posts,kind TEXT,created INTEGER,PRIMARY KEY(uid,pid,kind));
        CREATE TABLE IF NOT EXISTS follows(uid INTEGER REFERENCES users,target INTEGER REFERENCES users,PRIMARY KEY(uid,target));
        CREATE TABLE IF NOT EXISTS replies(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users,pid INTEGER REFERENCES posts,body TEXT,created INTEGER);
        CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,sender INTEGER REFERENCES users,recipient INTEGER REFERENCES users,body TEXT,created INTEGER,seen INTEGER DEFAULT 0);
        """)
        if db.execute("SELECT count(*) FROM users").fetchone()[0]:
            # Update only the original sample post when opening an existing Quad database.
            db.execute("""
                UPDATE posts SET body=?, image=?, location=?
                WHERE id=1 AND uid=1 AND image='/assets/hall.jpg' AND location='The Main Quad'
                AND body='Took the long way to class today. The quad really does look like a movie set sometimes. 🌿'
            """, ("Blue skies over STI Global City between classes. What’s your favorite spot on campus? 💙💛",
                  "/assets/sti-global-city.jpg", "STI College Global City"))
            return
        db.executemany("INSERT INTO users(name,handle,avatar,major,bio) VALUES (?,?,?,?,?)", PEOPLE)
        now = int(time.time())
        posts = [
            (1, "Blue skies over STI Global City between classes. What’s your favorite spot on campus? 💙💛", 0, "sti-global-city.jpg", "STI College Global City", 14),
            (2, "Anyone else in their “one more coffee and I’ll understand this” era? Putting together a study group for finals this Thursday. ☕ #StudyGroup", 1, "", "", 36),
            (3, "Bring a sketchbook to the courtyard tomorrow! A few of us are doing a lunchtime sketch swap. All skill levels welcome. #SketchClub", 2, "", "", 55),
            (4, "After Hours is back this Friday. Join Campus Radio for open decks and live sets at the Student Union. Doors at 6! #AfterHours", 3, "", "", 84),
            (5, "A quiet aisle, a good book, and an afternoon with no deadlines. Found my favorite study spot. #LibraryFinds", 1, "library.jpg", "Campus Library", 170),
            (6, "First full lecture of the week. Who else is taking the design elective this term?", 1, "campus.jpg", "", 190),
            (7, "From first-year orientation to this. Congrats to everyone crossing the stage! 🎓 #CampusLife", 0, "quad.jpg", "", 240),
        ]
        db.executemany("INSERT INTO posts(uid,body,circle,image,location,created) VALUES(?,?,?,?,?,?)", [(u,b,CIRCLES[c],'/assets/'+i if i else '',l,now-m*60) for u,b,c,i,l,m in posts])
        for pid, users in [(1,[2,3,4,5,6,7]),(2,[1,3,5]),(3,[1,4]),(4,[2,7])]:
            db.executemany("INSERT INTO reactions VALUES(?,?,'like',?)", [(u,pid,now-60) for u in users])
        db.execute("INSERT INTO reactions VALUES(3,1,'repost',?)", (now-400,))
        db.executemany("INSERT INTO replies(uid,pid,body,created) VALUES(?,1,?,?)",[(3,"My favorite spot to sketch between classes!",now-420),(6,"The light out there today was so good.",now-200)])

def key(secret, salt):
    return hashlib.scrypt(secret.encode(),salt=bytes.fromhex(salt),n=2**14,r=8,p=1).hex()

def objects(db, sql, params=()):
    return [dict(row) for row in db.execute(sql, params)]

class Handler(BaseHTTPRequestHandler):
    def respond(self, data, status=200, mime="application/json"):
        raw = json.dumps(data).encode() if mime == "application/json" else data
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length",str(len(raw)))
        self.send_header("Cache-Control","no-store" if mime == "application/json" else "no-cache")
        self.send_header("X-Content-Type-Options","nosniff")
        if getattr(self,"new_token",None):
            self.send_header("Set-Cookie",f"quad_session={self.new_token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000")
        self.end_headers()
        self.wfile.write(raw)

    def token(self, db, uid):
        self.new_token = secrets.token_urlsafe(32)
        db.execute("INSERT INTO sessions VALUES(?,?)",(self.new_token,uid))
        return uid

    def session(self, db):
        c = SimpleCookie(self.headers.get("Cookie",""))
        token = c.get("quad_session")
        row = db.execute("SELECT uid FROM sessions WHERE token=?", (token.value if token else "",)).fetchone()
        if row: return row[0]
        handle = "alex_" + secrets.token_hex(4)
        uid = db.execute("INSERT INTO users(name,handle,avatar,major,bio,guest) VALUES('Alex Morgan',?,'mia','Student','',1)",(handle,)).lastrowid
        return self.token(db,uid)

    def state(self, db, uid):
        people = objects(db, """SELECT u.id,name,handle,avatar,major,bio,guest,
            EXISTS(SELECT 1 FROM follows WHERE uid=? AND target=u.id) AS following,
            (SELECT count(*) FROM follows WHERE target=u.id) AS followers,
            (SELECT count(*) FROM follows WHERE uid=u.id) AS follows FROM users u WHERE guest=0 OR u.id=? OR EXISTS(SELECT 1 FROM posts WHERE uid=u.id) OR EXISTS(SELECT 1 FROM replies WHERE uid=u.id) OR EXISTS(SELECT 1 FROM messages WHERE (sender=u.id AND recipient=?) OR (sender=? AND recipient=u.id)) OR EXISTS(SELECT 1 FROM reactions WHERE uid=u.id AND kind='repost') OR EXISTS(SELECT 1 FROM follows WHERE uid=u.id AND target=?) OR EXISTS(SELECT 1 FROM follows WHERE uid=? AND target=u.id)""",(uid,uid,uid,uid,uid,uid))
        posts = objects(db,"""SELECT p.*,
            (SELECT count(*) FROM reactions WHERE pid=p.id AND kind='like') likes,
            (SELECT count(*) FROM reactions WHERE pid=p.id AND kind='repost') reposts,
            EXISTS(SELECT 1 FROM reactions WHERE pid=p.id AND uid=? AND kind='like') liked,
            EXISTS(SELECT 1 FROM reactions WHERE pid=p.id AND uid=? AND kind='save') saved,
            EXISTS(SELECT 1 FROM reactions WHERE pid=p.id AND uid=? AND kind='repost') reposted
            FROM posts p ORDER BY p.created DESC,p.id DESC""",(uid,uid,uid))
        return dict(me=uid,people=people,posts=posts,circles=CIRCLES,
            replies=objects(db,"SELECT * FROM replies ORDER BY id"),
            reposts=objects(db,"SELECT uid,pid,created FROM reactions WHERE kind='repost' ORDER BY created DESC"),
            messages=objects(db,"SELECT * FROM messages WHERE sender=? OR recipient=? ORDER BY id",(uid,uid)))

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/config.js":
            settings = {}
            env_file = ROOT / ".env"
            if env_file.exists():
                for line in env_file.read_text().splitlines():
                    name, sep, value = line.partition("=")
                    if sep: settings[name.strip()] = value.strip()
            url = os.getenv("SUPABASE_URL", settings.get("SUPABASE_URL", ""))
            key = os.getenv("SUPABASE_PUBLISHABLE_KEY", settings.get("SUPABASE_PUBLISHABLE_KEY", ""))
            config = {"url": url, "key": key} if url and key.startswith("sb_publishable_") else None
            return self.respond(("window.QUAD_CONFIG = " + json.dumps(config) + ";").encode(), mime="application/javascript")
        if path == "/api/state":
            with closing(connect()) as db, db:
                uid = self.session(db)
                state = self.state(db,uid)
            return self.respond(state)
        file = (PUBLIC / (path.lstrip("/") or "index.html")).resolve()
        if path.startswith("/uploads/") and Path(path).name == path[9:]:
            file = DATA / "uploads" / Path(path).name
        elif not file.is_relative_to(PUBLIC): return self.respond({"error":"Missing file"},404)
        if not file.is_file(): return self.respond({"error":"Missing file"},404)
        self.respond(file.read_bytes(),mime=mimetypes.guess_type(file)[0] or "application/octet-stream")

    def do_POST(self):
        if urlsplit(self.path).path != "/api/action": return self.respond({"error":"Unknown route"},404)
        if self.headers.get("Content-Type","").split(";")[0] != "application/json":
            return self.respond({"error":"JSON required"},415)
        try:
            length = int(self.headers.get("Content-Length",0))
            if not 0 < length <= 7000000: raise ValueError("Request is too large")
            data = json.loads(self.rfile.read(length))
            if not isinstance(data,dict): raise ValueError("Invalid request")
            with closing(connect()) as db, db:
                uid = self.session(db)
                uid = self.action(db,uid,data)
                state = self.state(db,uid)
            self.respond(state)
        except (ValueError,TypeError,KeyError) as e: self.respond({"error":str(e)},400)
        except sqlite3.IntegrityError: self.respond({"error":"That record is unavailable or the username is taken."},409)

    def action(self, db, uid, d):
        def value(field, limit, required=True):
            v=d.get(field,"")
            if not isinstance(v,str) or len(v.strip())>limit or (required and not v.strip()): raise ValueError(f"Check your {field} (maximum {limit} characters).")
            return v.strip()
        a=d["action"]
        now=int(time.time())
        if a in ("like","repost","save"):
            pid=int(d["pid"])
            if d["active"]: db.execute("INSERT OR IGNORE INTO reactions VALUES(?,?,?,?)",(uid,pid,a,now))
            else: db.execute("DELETE FROM reactions WHERE uid=? AND pid=? AND kind=?",(uid,pid,a))
        elif a=="follow":
            target=int(d["target"])
            if target==uid: raise ValueError("Choose another student")
            if d["active"]: db.execute("INSERT OR IGNORE INTO follows VALUES(?,?)",(uid,target))
            else: db.execute("DELETE FROM follows WHERE uid=? AND target=?",(uid,target))
        elif a=="post":
            body=value("body",1200,False)
            circle=value("circle",32)
            if circle not in CIRCLES: raise ValueError("Choose a campus space")
            img=d.get("image","")
            if not body and not img: raise ValueError("Write something or attach a photo")
            if img:
                header,encoded=img.split(",",1)
                ext={"data:image/jpeg;base64":"jpg","data:image/png;base64":"png","data:image/webp;base64":"webp"}.get(header)
                if not ext: raise ValueError("Choose a JPG, PNG, or WebP photo")
                raw=base64.b64decode(encoded,validate=True)
                valid=(ext=="jpg" and raw.startswith(b"\xff\xd8\xff")) or (ext=="png" and raw.startswith(b"\x89PNG\r\n\x1a\n")) or (ext=="webp" and raw[:4]==b"RIFF" and raw[8:12]==b"WEBP")
                if len(raw)>5000000 or not valid: raise ValueError("Choose a valid photo under 5 MB")
                folder=DATA/"uploads"
                folder.mkdir(exist_ok=True)
                filename=secrets.token_hex(16)+"."+ext
                (folder/filename).write_bytes(raw)
                img="/uploads/"+filename
            db.execute("INSERT INTO posts(uid,body,circle,image,location,created) VALUES(?,?,?,?,'',?)",(uid,body,circle,img,now))
        elif a=="reply": db.execute("INSERT INTO replies(uid,pid,body,created) VALUES(?,?,?,?)",(uid,int(d["pid"]),value("body",1200),now))
        elif a=="message":
            target=int(d["target"])
            if target==uid: raise ValueError("Choose another student")
            db.execute("INSERT INTO messages(sender,recipient,body,created) VALUES(?,?,?,?)",(uid,target,value("body",2000),now))
        elif a=="read":
            db.execute("UPDATE messages SET seen=1 WHERE recipient=? AND sender=?",(uid,int(d["target"])))
        elif a in ("register","login"):
            import re
            handle=value("handle",30).lower()
            password=value("password",256)
            if a=="register":
                if not re.fullmatch(r"[a-z0-9_]{3,30}",handle): raise ValueError("Use 3–30 letters, numbers, or underscores for your username")
                if len(password)<8: raise ValueError("Use at least 8 characters for your password")
                if not db.execute("SELECT guest FROM users WHERE id=?",(uid,)).fetchone()[0]: raise ValueError("Sign out before creating another account")
                salt=secrets.token_hex(16)
                db.execute("UPDATE users SET name=?,handle=?,password=?,guest=0,avatar='' WHERE id=?",(value("name",50),handle,salt+":"+key(password,salt),uid))
            else:
                user=db.execute("SELECT id,password FROM users WHERE handle=?",(handle,)).fetchone()
                if not user or not user["password"]: raise ValueError("Username or password is incorrect")
                salt,digest=user["password"].split(":")
                if not hmac.compare_digest(key(password,salt),digest): raise ValueError("Username or password is incorrect")
                uid=self.token(db,user["id"])
        elif a=="logout":
            token=SimpleCookie(self.headers.get("Cookie","")).get("quad_session")
            if token: db.execute("DELETE FROM sessions WHERE token=?",(token.value,))
            uid=self.session(db)
        elif a=="profile":
            db.execute("UPDATE users SET name=?,major=?,bio=? WHERE id=?",(value("name",50),value("major",50,False),value("bio",220,False),uid))
        else: raise ValueError("Unknown action")
        return uid

if __name__ == "__main__":
    import argparse
    parser=argparse.ArgumentParser()
    parser.add_argument("--port",type=int,default=int(os.getenv("PORT","3000")))
    parser.add_argument("--host",default=os.getenv("HOST","127.0.0.1"))
    args=parser.parse_args()
    initialize()
    with ThreadingHTTPServer((args.host,args.port),Handler) as server:
        print(f"Quad is running at http://{args.host}:{server.server_port}",flush=True)
        server.serve_forever()
