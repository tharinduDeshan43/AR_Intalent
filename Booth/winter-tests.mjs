import fs from 'node:fs'
let t=fs.readFileSync('tests/controls.mjs','utf8')
t=t.replace(/  await page.locator\('label'\)[\s\S]*?  await click\('Done'\)/,`  await click('Done')
  await page.getByLabel('Floor snow').fill('42')
  await page.getByLabel('Window snow').fill('67')`).replace("selectOption('Rails')","selectOption('Window 4')").replace(/  await click\('Settings'\)\s*assert.equal[\s\S]*?await click\('Open gift'\)/,`  assert.equal(await page.getByLabel('Floor snow').inputValue(),'42')
  assert.equal(await page.getByLabel('Window snow').inputValue(),'67')
  await click('Santa')
  await click('Deer')`).replace("  await click('Antlers')\n  await click('Wave')\n  await click('Reindeer')","  await click('Santa')\n  await click('Deer')")
fs.writeFileSync('tests/controls.mjs',t)