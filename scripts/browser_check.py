"""Exercise the browser-based workout studio and capture showcase screenshots."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

folder = Path(__file__).resolve().parents[1]/"showcase/public/screens"
folder.mkdir(parents=True,exist_ok=True)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(args=[
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
    ])
    context = browser.new_context(
        viewport={"width":1440,"height":960},
        permissions=["camera"],
    )
    page = context.new_page()
    page.set_default_timeout(90000)
    repository = os.environ.get("GITHUB_REPOSITORY", "")
    base = f"/{repository.split('/')[1]}/" if repository else "/"
    page.goto(f"http://127.0.0.1:4173{base}")
    expect(page.get_by_text("Camera stays on this device")).to_be_visible()
    expect(page.locator(".metrics strong").first).to_have_text("0")
    page.screenshot(path=str(folder/"dashboard.png"))
    page.get_by_role("button",name="Start a workout").click()
    expect(page.get_by_text("Camera opens when you start.")).to_be_visible()
    page.screenshot(path=str(folder/"live.png"))
    page.get_by_role("button",name="Start session").click()
    expect(page.get_by_role("button",name="Pause",exact=True)).to_be_visible()
    page.screenshot(path=str(folder/"live.png"))
    page.get_by_role("button",name="Pause",exact=True).click()
    page.get_by_role("button",name="Resume",exact=True).click()
    page.get_by_role("button",name="Reset reps").click()
    page.get_by_role("button",name="Stop & save").click()
    expect(page.locator(".metrics strong").first).to_have_text("1")
    page.get_by_role("button",name="History",exact=True).click()
    expect(page.get_by_role("cell",name="Squats")).to_be_visible()
    page.reload()
    page.get_by_role("button",name="History",exact=True).click()
    expect(page.get_by_role("cell",name="Squats")).to_be_visible()
    browser.close()
