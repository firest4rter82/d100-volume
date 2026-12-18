# Screenshot the dashboard: python scripts/shoot_app.py <base> <password-file> <prefix> [prospect_id]
import sys, asyncio
from playwright.async_api import async_playwright
base, pwfile, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
pid = sys.argv[4] if len(sys.argv) > 4 else None
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for w, h, tag in [(1440, 900, "desktop"), (390, 844, "mobile")]:
            ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if w < 500 else 1)
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(base + "/login", wait_until="load")
            if tag == "desktop": await pg.screenshot(path=f"{prefix}-login-{tag}.png")
            await pg.fill("input[name=password]", open(pwfile).read().strip())
            await pg.click("button[type=submit]")
            await pg.wait_for_selector(".stats, .empty", timeout=15000)
            await pg.wait_for_timeout(600)
            await pg.screenshot(path=f"{prefix}-list-{tag}.png", full_page=True)
            await pg.goto(base + "/#/new", wait_until="load"); await pg.wait_for_selector("#nf")
            await pg.screenshot(path=f"{prefix}-new-{tag}.png", full_page=True)
            if pid:
                await pg.goto(base + "/#/g/" + pid, wait_until="load"); await pg.wait_for_selector(".ed")
                await pg.wait_for_timeout(1500)
                await pg.screenshot(path=f"{prefix}-editor-{tag}.png", full_page=(tag == "desktop"))
            print(tag, "errors:", errs)
            await ctx.close()
        await b.close()
asyncio.run(main())
