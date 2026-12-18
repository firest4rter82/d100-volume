# Visit a published gift page as a stranger (no dashboard cookie), scroll + click, and take hero screenshots.
import sys, asyncio
from playwright.async_api import async_playwright
url, prefix = sys.argv[1], sys.argv[2]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for w, h, tag, mob in [(1440, 900, "desktop", False), (390, 844, "mobile", True)]:
            c = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
            g = await c.new_page(); errs = []; g.on("pageerror", lambda e: errs.append(str(e)))
            await g.goto(url, wait_until="domcontentloaded"); await g.wait_for_timeout(5000)
            await g.screenshot(path=f"{prefix}-top-{tag}.png")
            if tag == "desktop":
                for y in range(0, 30000, 900):
                    await g.evaluate(f"window.scrollTo(0,{y})"); await g.wait_for_timeout(120)
                await g.evaluate("window.scrollTo(0,document.body.scrollHeight)"); await g.wait_for_timeout(800)
                cam = g.locator(".camp").first
                if await cam.count():
                    await cam.scroll_into_view_if_needed(); await cam.click(); await g.wait_for_timeout(800)
                await g.evaluate("window.scrollTo(0,0)")
                await g.screenshot(path=f"{prefix}-full-{tag}.png", full_page=True)
            print(tag, "errors", errs)
            await c.close()
        await b.close()
asyncio.run(main())
