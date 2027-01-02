import { expect, test } from "@playwright/test"

import { RADAR, ROWS } from "@/lib/radar"

/** What a visitor does. Expected numbers come from the same data the page was built with. */

// The best score on the radar is always in the table and on the chart.
const lead = [...RADAR].sort((a, b) => b.chance - a.chance || a.name.localeCompare(b.name))[0]
const errors: string[] = []

test.beforeEach(async ({ page }) => {
  errors.length = 0
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()))
  await page.emulateMedia({ reducedMotion: "reduce" })
})

test.afterEach(() => expect(errors).toEqual([]))

test("the page names the leading company and shows the radar", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(lead.name)
  await expect(page.getByText(`${RADAR.length} of ${ROWS.length} companies`)).toBeVisible()
})

test("search narrows the table and Reset brings it back", async ({ page }) => {
  await page.goto("/")
  const search = page.getByRole("searchbox", { name: "Search companies by name" })
  await search.fill(lead.name)
  const count = RADAR.filter((row) => row.name.toLowerCase().includes(lead.name.toLowerCase())).length
  await expect(page.getByText(`${count} of ${ROWS.length} companies`)).toBeVisible()
  await expect(page).toHaveURL(/[?&]q=/)

  await search.fill("no company is called this")
  await expect(page.getByText("No companies match.")).toBeVisible()
  await page.getByRole("button", { name: "Reset filters" }).click()
  await expect(search).toHaveValue("")
  await expect(page.getByText(`${RADAR.length} of ${ROWS.length} companies`)).toBeVisible()
})

test("the filter builder works once its code has arrived", async ({ page }) => {
  await page.goto("/")
  await expect(async () => {
    await page.getByRole("button", { name: /add filter/i }).click()
    await expect(page.getByText("Round stage", { exact: true })).toBeVisible({ timeout: 500 })
  }).toPass()
})

test("a company opens from the table, goes into the address and closes again", async ({ page }) => {
  await page.goto("/")
  await page.getByRole("cell", { name: lead.name }).first().click()
  const panel = page.getByRole("dialog")
  await expect(panel.getByRole("heading", { name: lead.name })).toBeVisible()
  await expect(page).toHaveURL(/[?&]company=/)
  await page.keyboard.press("Escape")
  await expect(panel).toBeHidden()
  await expect(page).not.toHaveURL(/company=/)
})

test("a shared link opens the same company", async ({ page }) => {
  await page.goto(`/?company=${encodeURIComponent(lead.name)}`)
  await expect(page.getByRole("dialog").getByRole("heading", { name: lead.name })).toBeVisible()
})

test("on a phone the company opens from the bottom", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/?company=${encodeURIComponent(lead.name)}`)
  await expect(page.getByRole("dialog")).toHaveAttribute("data-side", "bottom")
})

test("notes stay after a reload", async ({ page }) => {
  await page.goto(`/?company=${encodeURIComponent(lead.name)}`)
  const note = page.getByPlaceholder("One line, e.g. who to write to")
  await note.fill("Ask about the team")
  await note.blur()
  await page.reload()
  await expect(page.getByPlaceholder("One line, e.g. who to write to")).toHaveValue("Ask about the team")
})
