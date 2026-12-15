export async function choose(page, control, label) {
  await control.click();
  await page.getByRole('option', { name: label, exact: true }).click();
}
