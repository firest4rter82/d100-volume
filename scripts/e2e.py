# End-to-end through the real dashboard UI: create -> scrape -> note -> samples -> publish -> visit as a stranger -> open shows up.
import sys, asyncio, json, re, time
from playwright.async_api import async_playwright
BASE = "https://app.yourdomain.com"
PW = open(".secrets/admin-password.txt").read().strip()
first, last, brand, site, pct, code = sys.argv[1:7]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        pg = await ctx.new_page()
        errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(BASE + "/login"); await pg.fill("input[name=password]", PW); await pg.click("button[type=submit]")
        await pg.wait_for_selector(".stats, .empty")
        await pg.click("text=New gift >> nth=0"); await pg.wait_for_selector("#nf")
        await pg.fill("#n-first", first); await pg.fill("#n-last", last); await pg.fill("#n-brand", brand); await pg.fill("#n-web", site)
        await pg.fill("#n-pct", pct); await pg.fill("#n-code", code)
        await pg.fill("#n-brief", "Test run of the platform. Lead with their best-selling product on the homepage.")
        await pg.screenshot(path="shots/prod-new-filled-desktop.png", full_page=True)
        t = time.time(); await pg.click("#nf button[type=submit]")
        await pg.wait_for_selector(".brandbox", timeout=120000); print("scrape", round(time.time() - t), "s")
        pid = re.search(r"#/g/([a-z0-9]+)", pg.url).group(1); print("id", pid)
        await pg.fill("#f-personal_notes", ""); 
        await pg.click("details.more summary >> nth=0"); await pg.select_option("#f-is_test", "1"); await pg.wait_for_timeout(1500)
        t = time.time(); await pg.click("[data-act=note]")
        await pg.wait_for_function("document.querySelector('#f-note').value.length>40", timeout=60000); print("note", round(time.time() - t), "s")
        print("NOTE:\n" + await pg.input_value("#f-note"))
        t = time.time(); await pg.click("[data-act=samples]")
        await pg.wait_for_selector("#toast.on >> text=/^(Samples ready|Every slot)/", timeout=600000); print("samples", round(time.time() - t), "s")
        await pg.wait_for_timeout(800)
        await pg.click("[data-act=publish]"); await pg.wait_for_selector("text=Update live page", timeout=60000)
        slug = await pg.input_value("#f-slug"); print("slug", slug)
        await pg.screenshot(path="shots/prod-editor-desktop.png", full_page=True)
        # visit as a stranger
        c2 = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        g = await c2.new_page(); await g.goto(f"https://{slug}.yourdomain.com/", wait_until="load"); await g.wait_for_timeout(2500)
        await g.mouse.wheel(0, 3000); await g.wait_for_timeout(1500)
        await c2.close()
        await pg.wait_for_timeout(2000)
        await pg.goto(BASE + "/#/", wait_until="load"); await pg.wait_for_selector("tbody tr")
        row = await pg.inner_text(f"tr[data-id='{pid}']"); print("ROW:", row.replace("\n", " | "))
        print("errors", errs)
        json.dump({"id": pid, "slug": slug}, open("/tmp/e2e.json", "w"))
        await b.close()
asyncio.run(main())
