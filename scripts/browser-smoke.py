"""Finite, isolated Firefox/WebDriver smoke test; no Python packages required.

Requires Firefox and geckodriver (GECKODRIVER may point to its executable).
Build first: bun run build --webpack. Run: python3 scripts/browser-smoke.py
All child processes stop on success/failure; test data is separate from the demo.
"""

import base64
import json
import os
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ARTIFACTS = ROOT / ".data" / "browser-artifacts"
ARTIFACTS.mkdir(parents=True, exist_ok=True)
DRIVER = os.environ.get(
    "GECKODRIVER", shutil.which("geckodriver") or str(ROOT / ".data" / "geckodriver")
)
FIREFOX = os.environ.get(
    "FIREFOX_BINARY",
    "/Applications/Firefox Developer Edition.app/Contents/MacOS/firefox",
)
FFMPEG = os.environ.get("FFMPEG_PATH", shutil.which("ffmpeg") or "ffmpeg")
BUN = shutil.which("bun") or "bun"
NODE = shutil.which("node") or "node"
BASE = "http://127.0.0.1:3107"
WEBDRIVER = "http://127.0.0.1:4446"
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))
ELEMENT = "element-6066-11e4-a52e-4f735466cecf"


def request(method, url, data=None):
    body = json.dumps(data).encode() if data is not None else None
    req = urllib.request.Request(
        url, data=body, headers={"Content-Type": "application/json"}, method=method
    )
    try:
        with OPENER.open(req, timeout=45) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        raise RuntimeError(error.read().decode()) from error


def wait(fn, label, timeout=25):
    end = time.monotonic() + timeout
    last = None
    while time.monotonic() < end:
        try:
            result = fn()
            if result:
                return result
        except Exception as error:
            last = error
        time.sleep(0.25)
    raise AssertionError(f"Timed out: {label}; last error: {last}")


class Browser:
    def __init__(self):
        self.id = request(
            "POST",
            WEBDRIVER + "/session",
            {
                "capabilities": {
                    "alwaysMatch": {
                        "browserName": "firefox",
                        "moz:firefoxOptions": {
                            "binary": FIREFOX,
                            "args": ["-headless"],
                            "prefs": {
                                "browser.download.folderList": 2,
                                "browser.download.dir": str(ARTIFACTS),
                                "browser.helperApps.neverAsk.saveToDisk": "image/png,video/mp4",
                            },
                        },
                    }
                }
            },
        )["value"]["sessionId"]

    def call(self, method, path, data=None):
        return request(method, WEBDRIVER + "/session/" + self.id + path, data)["value"]

    def js(self, script, *args):
        return self.call(
            "POST", "/execute/sync", {"script": script, "args": list(args)}
        )

    def state(self):
        return self.call(
            "POST",
            "/execute/async",
            {
                "script": "const done=arguments[arguments.length-1]; fetch('/api/festival').then(r=>r.json()).then(done).catch(e=>done({error:String(e)}));",
                "args": [],
            },
        )

    def go(self, path):
        self.call("POST", "/url", {"url": BASE + path})
        wait(
            lambda: self.js(
                "return !!document.querySelector('h1') && !document.querySelector('.connection-strip')"
            ),
            "connected route " + path,
        )
        self.js(
            "const original=window.fetch; window.__actionResponses=[]; window.fetch=async (...args)=>{const response=await original(...args); if(String(args[0]).includes('/api/actions')) window.__actionResponses.push({status:response.status,body:await response.clone().json()}); return response;};"
        )

    def find(self, selector, using="css selector"):
        return self.call("POST", "/element", {"using": using, "value": selector})[
            ELEMENT
        ]

    def click(self, selector, using="css selector"):
        element = wait(lambda: self.find(selector, using), "element " + selector)
        self.call("POST", "/element/" + element + "/click", {})

    def text_button(self, text, scope=""):
        self.click(
            f"{scope}//button[contains(normalize-space(.), {json.dumps(text)})]",
            "xpath",
        )

    def fill(self, selector, text):
        element = wait(lambda: self.find(selector), "field " + selector)
        self.call("POST", "/element/" + element + "/value", {"text": str(text)})

    def screenshot(self, name):
        time.sleep(0.8)
        result = self.call("GET", "/screenshot")
        (ARTIFACTS / (name + ".png")).write_bytes(base64.b64decode(result))

    def resize(self, width, height):
        self.call("POST", "/window/rect", {"width": width, "height": height})

    def close(self):
        self.call("DELETE", "")


def main():
    if not Path(DRIVER).is_file() and not shutil.which(DRIVER):
        raise SystemExit("Install geckodriver, or set GECKODRIVER to its executable.")
    children = []
    browser = None
    with tempfile.TemporaryDirectory(
        prefix="browser-test-", dir=ROOT / ".data"
    ) as work:
        work = Path(work)
        env = {
            **os.environ,
            "FESTIVAL_DATA_DIR": str(work / "state"),
            "OPENAI_API_KEY": "",
            "NODE_ENV": "production",
        }
        try:
            for command, log in [
                (
                    [
                        NODE,
                        "node_modules/next/dist/bin/next",
                        "start",
                        "--port",
                        "3107",
                        "--hostname",
                        "127.0.0.1",
                    ],
                    "next.log",
                ),
                ([DRIVER, "--host", "127.0.0.1", "--port", "4446"], "geckodriver.log"),
            ]:
                with (ARTIFACTS / log).open("w") as output:
                    children.append(
                        subprocess.Popen(
                            command,
                            cwd=ROOT,
                            env=env,
                            stdout=output,
                            stderr=subprocess.STDOUT,
                        )
                    )
            wait(
                lambda: OPENER.open(BASE, timeout=3).status == 200,
                "Next production server",
            )
            wait(lambda: request("GET", WEBDRIVER + "/status"), "WebDriver")
            audio, video = work / "original-demo.wav", work / "original-demo.mp4"
            subprocess.run(
                [
                    FFMPEG,
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-f",
                    "lavfi",
                    "-i",
                    "sine=frequency=440:duration=25",
                    "-y",
                    str(audio),
                ],
                check=True,
                timeout=20,
            )
            subprocess.run(
                [
                    FFMPEG,
                    "-hide_banner",
                    "-loglevel",
                    "error",
                    "-f",
                    "lavfi",
                    "-i",
                    "testsrc2=size=360x640:rate=24",
                    "-f",
                    "lavfi",
                    "-i",
                    "sine=frequency=660:duration=12",
                    "-t",
                    "12",
                    "-c:v",
                    "libx264",
                    "-preset",
                    "ultrafast",
                    "-c:a",
                    "aac",
                    "-pix_fmt",
                    "yuv420p",
                    "-y",
                    str(video),
                ],
                check=True,
                timeout=30,
            )
            browser = Browser()
            browser.resize(1440, 1100)
            browser.go("/")
            wait(
                lambda: browser.js("return document.fonts.status==='loaded'"),
                "self-hosted fonts",
            )
            assert not browser.js(
                "return document.documentElement.scrollWidth>innerWidth"
            ), "Desktop overflow"
            browser.screenshot("home-desktop")
            browser.go("/quests")
            browser.click(
                "//button[contains(@class,'quest-card')][contains(.,'First wave at Main Stage')]",
                "xpath",
            )
            browser.text_button("Accept quest")
            wait(
                lambda: browser.js("return !!document.querySelector('#station-token')"),
                "accepted QR quest",
            )
            browser.text_button("Use demo station")
            wait(
                lambda: browser.js(
                    "return document.body.textContent.includes('Memory made. XP earned.')"
                ),
                "verified check-in",
            )
            assert browser.state()["profile"]["xp"] == 2650, "QR XP award"
            browser.go("/artist/studio")
            browser.fill('input[aria-label="Select audio file"]', audio)
            browser.click(".w-consent input")
            browser.text_button("Upload track")
            wait(lambda: len(browser.state()["songs"]) == 2, "uploaded song")
            wait(
                lambda: browser.js(
                    "return document.querySelector('.w-song-title')?.textContent.includes('original-demo')"
                ),
                "selected uploaded song",
            )
            browser.text_button("Generate 3 concepts")
            wait(
                lambda: browser.js(
                    "return document.querySelectorAll('.w-concept').length===3"
                ),
                "creative concepts",
            )
            browser.text_button(
                "Launch campaign", "(//article[contains(@class,'w-concept')])[1]"
            )
            campaign = wait(
                lambda: next(
                    (
                        c
                        for c in browser.state()["campaigns"]
                        if c["id"] not in ["campaign-neon", "campaign-orange"]
                    ),
                    None,
                ),
                "launched artist campaign",
            )
            browser.screenshot("artist-studio")
            browser.go("/creator-hub")
            browser.click(
                f"//button[contains(@class,'quest-card')][contains(.,{json.dumps(campaign['title'])})]",
                "xpath",
            )
            browser.text_button("Accept quest")
            wait(
                lambda: browser.js("return !!document.querySelector('.upload-zone')"),
                "video quest accepted",
            )
            browser.fill('.upload-zone input[type="file"]', video)
            browser.fill(
                "#submission-caption", "Browser-tested original festival story"
            )
            browser.click(
                "(//label[contains(@class,'checkbox-label')]/input)[1]", "xpath"
            )
            browser.click(
                "(//label[contains(@class,'checkbox-label')]/input)[2]", "xpath"
            )
            browser.text_button("Submit for review")
            wait(
                lambda: browser.js(
                    "return !!document.querySelector('.submission-feedback')"
                ),
                "pending submission",
            )
            assert browser.state()["profile"]["xp"] == 2650, "Upload must not award XP"
            browser.text_button("Generate a 10-second edit")
            wait(
                lambda: any(
                    j["status"] == "queued" for j in browser.state()["renderJobs"]
                ),
                "queued edit",
            )
            subprocess.run(
                [BUN, "run", "worker", "--once"],
                cwd=ROOT,
                env=env,
                check=True,
                timeout=100,
            )
            rendered = next(
                j for j in browser.state()["renderJobs"] if j.get("submissionId")
            )
            assert rendered["status"] == "completed", rendered
            browser.go("/artist/submissions")
            browser.text_button(
                "Approve",
                "//article[contains(@class,'w-review')][contains(.,'Browser-tested original festival story')]",
            )
            browser.text_button("Confirm approval")
            wait(lambda: browser.state()["profile"]["xp"] == 3000, "approval XP award")
            browser.go("/leaderboard")
            assert browser.js(
                "return document.querySelector('.leaderboard-you').textContent.includes('3,000')"
            ), "Leaderboard updates"
            browser.go("/sponsor")
            browser.screenshot("sponsor-overview")
            browser.go("/organizer/live")
            browser.text_button("Issue station token")
            wait(
                lambda: browser.js(
                    "return !!document.querySelector('canvas[aria-label]')"
                ),
                "real QR canvas",
            )
            browser.go("/wrapped")
            browser.screenshot("wrapped")
            browser.text_button("Save this story as PNG")
            wait(
                lambda: (ARTIFACTS / "alex-festival-wrapped-1.png").exists(),
                "actual story PNG download",
            )
            browser.resize(390, 900)
            for route in [
                "/",
                "/quests",
                "/artists",
                "/creator-hub",
                "/leaderboard",
                "/rewards",
                "/squad",
                "/profile",
                "/wrapped",
                "/explore",
                "/artist/studio",
                "/organizer/live",
            ]:
                browser.go(route)
                time.sleep(0.4)
                assert not browser.js(
                    "return document.documentElement.scrollWidth>innerWidth+1"
                ), "Mobile overflow: " + route
                if route == "/":
                    browser.screenshot("home-mobile")
                    browser.click('button[aria-label="Open navigation"]')
                    assert browser.js(
                        "return document.querySelector('.sidebar').classList.contains('sidebar-open')"
                    ), "Mobile navigation"
                    browser.click('button[aria-label="Close navigation"]')
            print(
                "PASS: desktop/mobile layouts, QR XP, audio upload, concepts, campaign, video submission, real FFmpeg MP4, approval XP, leaderboard, organizer QR, and Wrapped PNG export."
            )
            print("Screenshots and logs: .data/browser-artifacts/")
        except Exception:
            if browser:
                try:
                    print(
                        "Action responses:",
                        browser.js("return window.__actionResponses"),
                    )
                    browser.screenshot("failure")
                    (ARTIFACTS / "failure-state.json").write_text(
                        json.dumps(browser.state(), indent=2)
                    )
                except Exception:
                    pass
            raise
        finally:
            if browser:
                try:
                    browser.close()
                except Exception:
                    pass
            for child in reversed(children):
                child.terminate()
                try:
                    child.wait(timeout=10)
                except subprocess.TimeoutExpired:
                    child.kill()
                    child.wait()


if __name__ == "__main__":
    main()
