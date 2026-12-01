import assert from "node:assert/strict"
import { chromium } from "playwright-core"

async function waitForFocus(locator) {
  await locator.and(locator.page().locator(":focus")).waitFor({ state: "attached" })
}

async function reorder(handle, direction) {
  await handle.focus()
  await handle.press("Space")
  await handle.press(direction)
  await handle.press("Enter")
}

async function verifyEditor(page, bundle, stylesheet) {
  await page.setContent('<main id="root"></main>')
  if (stylesheet) await page.addStyleTag({ content: stylesheet })
  await page.addScriptTag({ content: bundle })

  const canvas = page.getByRole("region", { name: "Canvas" })
  const contact = canvas.getByRole("region", { name: "Contact" })
  const profile = canvas.getByRole("region", { name: "Profile" })
  const contactScore = contact.getByRole("button", { name: "Reorder Profile score" })
  const profileScore = profile.getByRole("button", { name: "Reorder Profile score" })
  const selectedProperty = page.getByRole("region", { name: "Field properties" })
  const status = page.getByRole("group", { name: "Edit history" }).getByRole("status")
  const order = async region => region.getByRole("button", { name: /^Reorder / })
    .evaluateAll(buttons => buttons.map(button => button.getAttribute("aria-label")))

  await contactScore.waitFor()
  await reorder(contactScore, "ArrowUp")
  await waitForFocus(contactScore)
  assert.deepEqual(await order(contact), ["Reorder Profile score", "Reorder Work email"])
  assert.equal(await selectedProperty.getByLabel("Maximum score").inputValue(), "5")

  await page.keyboard.press("Control+z")
  await status.filter({ hasText: "Change undone" }).waitFor()
  assert.deepEqual(await order(contact), ["Reorder Work email", "Reorder Profile score"])

  await reorder(contactScore, "ArrowDown")
  await profileScore.waitFor()
  await waitForFocus(profileScore)
  assert.deepEqual(await order(contact), ["Reorder Work email"])
  assert.deepEqual(await order(profile), ["Reorder Profile score"])

  await page.keyboard.press("Control+z")
  await contactScore.waitFor()
  await page.keyboard.press("Control+Shift+z")
  await profileScore.waitFor()

  const max = selectedProperty.getByLabel("Maximum score")
  await max.fill("8")
  await max.fill("9")
  assert.equal(await page.getByRole("form", { name: "Consumer onboarding" }).getByLabel("Profile score").getAttribute("max"), "9")
  await max.press("Control+z")
  assert.equal(await max.inputValue(), "5")
  await waitForFocus(max)

  const emailRow = contact.getByRole("button", { name: "Reorder Work email" }).locator("..")
  await profileScore.scrollIntoViewIfNeeded()
  const sourceBox = await profileScore.boundingBox()
  const targetBox = await emailRow.boundingBox()
  assert.ok(sourceBox && targetBox)
  const sourceX = sourceBox.x + sourceBox.width / 2
  const sourceY = sourceBox.y + sourceBox.height / 2
  const targetX = targetBox.x + targetBox.width / 2
  const targetY = targetBox.y + targetBox.height / 4
  await page.mouse.move(sourceX, sourceY)
  await page.mouse.down()
  await page.mouse.move(targetX, targetY, { steps: 12 })
  const dragPreview = page.locator(".fsk-editor__drag-preview")
  await dragPreview.waitFor()
  const preview = await dragPreview.boundingBox()
  assert.ok(preview && preview.x < targetX, "The preview remains attached at the drag grip")
  await emailRow.and(page.locator("[data-fsk-target]")).waitFor()
  await page.mouse.up()
  await contactScore.waitFor()
  await waitForFocus(contactScore)
  assert.deepEqual(await order(contact), ["Reorder Profile score", "Reorder Work email"])
  await page.keyboard.press("Control+z")
  await profileScore.waitFor()
}

async function verifyRenderer(page, bundle) {
  await page.setContent('<main id="root"></main>')
  await page.addScriptTag({ content: bundle })

  const form = page.getByRole("form", { name: "Consumer onboarding" })
  const email = form.getByLabel("Work email")
  const score = form.getByLabel("Profile score")
  const submit = form.getByRole("button", { name: "Submit" })
  await submit.press("Enter")
  await form.getByRole("alert").waitFor()
  await waitForFocus(email)

  await email.fill("avery@example.com")
  await score.fill("9")
  await submit.press("Enter")
  await form.getByText("Enter a score from 1 to 5.").waitFor()
  await waitForFocus(score)

  await score.fill("4")
  await submit.press("Enter")
  const output = page.getByLabel("Submitted values")
  await output.filter({ hasText: "avery@example.com" }).waitFor()
  assert.deepEqual(JSON.parse(await output.textContent()), { workEmail: "avery@example.com", profileScore: 4 })
}

export async function verifyBrowser({ renderer, editor, stylesheet }) {
  const channel = process.env.FSK_BROWSER_CHANNEL
  const browser = await chromium.launch(channel ? { channel } : {})
  try {
    const editorPage = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    editorPage.setDefaultTimeout(10_000)
    await verifyEditor(editorPage, editor, stylesheet)
    const rendererPage = await browser.newPage()
    rendererPage.setDefaultTimeout(10_000)
    await verifyRenderer(rendererPage, renderer)
    console.log("Browser verified pointer and keyboard moves, focus, undo and redo, and custom-field submission.")
  } finally {
    await browser.close()
  }
}
