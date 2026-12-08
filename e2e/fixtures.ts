import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Page, expect } from '@playwright/test';

// Accounts and school written by the end-to-end server of coach-backend
export const fixtures = JSON.parse(
  fs.readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), '../../coach-backend/.e2e/fixtures.json'),
    'utf8',
  ),
) as { adminEmail: string; coachEmail: string; schoolName: string; schoolId: string; qr: string; otp: string };

export const API = 'http://localhost:3000/api';

// Session of the browser written by the global setup
export const AUTH_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '.auth.json');

// Login by code, as a user does: the server of the tests accepts its fixed code
export const login = async (page: Page) => {
  await page.goto('./');
  await page.getByPlaceholder('nom@exemple.cd').fill(fixtures.adminEmail);
  await page.getByRole('button', { name: 'Recevoir un code de connexion' }).click();
  await expect(page.getByText(`Un code a été envoyé à ${fixtures.adminEmail}.`)).toBeVisible();
  // One box per digit
  const boxes = page
    .getByLabel('Saisissez le code envoyé à votre adresse e-mail')
    .locator('xpath=ancestor::div[1]')
    .locator('input');
  const digits = (await boxes.count()) >= fixtures.otp.length ? boxes : page.locator('input:not([type="email"])');
  for (let index = 0; index < fixtures.otp.length; index++) {
    await digits.nth(index).fill(fixtures.otp[index]);
  }
  await page.getByRole('button', { name: 'Vérifier le code' }).click();
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
};
