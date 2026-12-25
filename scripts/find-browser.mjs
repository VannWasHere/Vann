import { existsSync } from 'node:fs'

const BROWSERS = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]

/** A local Chromium browser for the scripts that render something. CHROME_PATH picks another one. */
export function findBrowser() {
  const browser = BROWSERS.find((path) => path && existsSync(path))
  if (!browser) throw new Error('No Chromium browser found. Set CHROME_PATH to Chrome, Edge or Brave.')
  return browser
}
