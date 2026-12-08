import { expect, test } from '@playwright/test';
import { AUTH_FILE, login } from './fixtures';

// B27: the administration shows what the devices sent, prints the documents, edits the PDP
// rules and exports the data. The global setup sends the observation of Jean MUTOMBO.
test.describe.configure({ mode: 'serial' });

test.describe('connexion', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('un administrateur se connecte avec le code reçu', async ({ page }) => {
    await login(page);
  });
});

test.describe('connecté', () => {
  test.use({ storageState: AUTH_FILE });
  test.beforeEach(async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  });

  test('le tableau de bord compte les séances reçues, par fonction et par zone', async ({ page }) => {
    // The period of the current school year counts the session sent a few minutes ago
    await expect(page.getByText('Aucune séance sur cette période')).toHaveCount(0);
    const closed = page.getByText('Séances clôturées', { exact: true }).first().locator('..');
    await expect(closed).toContainText(/[1-9]/);
    await expect(page.getByText("Par fonction de l'observateur")).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Inspecteur.trice' }).first()).toBeVisible();
    await expect(page.getByText('Cotes globales par sous-domaine')).toBeVisible();
  });

  test('la fiche d’une séance montre la grille, le PDP et imprime les deux documents', async ({ page }) => {
    await page.getByRole('link', { name: "Séances d'observation" }).click();
    await page.getByPlaceholder('Enseignant.e, observateur, établissement…').fill('MUTOMBO');
    // Each run of the tests sends one more session of the same teacher
    await page
      .getByRole('cell', { name: /Jean MUTOMBO/ })
      .first()
      .click();

    await expect(page.getByRole('heading', { name: 'Jean MUTOMBO' })).toBeVisible();
    await expect(page.getByText('Clôturée').first()).toBeVisible();
    await expect(page.getByText("Temps consacré à l'apprentissage")).toBeVisible();

    await page.getByRole('tab', { name: 'PDP' }).click();
    await expect(page.getByText('Objectif de lecture')).toBeVisible();
    await page.getByRole('tab', { name: 'Notes' }).click();
    await expect(page.getByText('Lecture en groupes')).toBeVisible();

    // The document is laid out in a hidden frame, then printed (no dialog in a headless browser)
    await page.getByRole('button', { name: "Fiche d'observation" }).click();
    const frame = page.frameLocator('#cd-print-frame');
    // The frame has no size on the screen: its content is checked, not its visibility
    await expect(frame.locator('body')).toContainText("Outil d'observation des pratiques de classe");
    await expect(frame.locator('body')).toContainText('Jean MUTOMBO');
    await expect(frame.locator('.page')).toHaveCount(4);

    await page.getByRole('button', { name: 'PDP', exact: true }).click();
    await expect(frame.locator('body')).toContainText('Plan de développement professionnel');
    await expect(frame.locator('body')).toContainText('Objectif de lecture');
  });

  test('une nouvelle version des règles du PDP est préparée, modifiée puis publiée', async ({ page }) => {
    await page.getByRole('link', { name: 'Règles du PDP' }).click();
    const create = page.getByRole('button', { name: /Préparer une nouvelle version|Reprendre le brouillon/ });
    await create.click();
    await expect(page.getByText('Brouillon', { exact: true })).toBeVisible();

    // A value other than the current one, so that the draft really changes
    const threshold = page.getByRole('spinbutton').first();
    const value = String((Number(await threshold.inputValue()) % 5) + 1);
    await threshold.fill(value);
    await expect(page.getByText('Modifications non enregistrées')).toBeVisible();
    await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click();
    await expect(page.getByText('Brouillon enregistré')).toBeVisible();

    await page.getByRole('button', { name: 'Publier', exact: true }).click();
    const dialog = page.locator('.swal2-popup');
    await expect(dialog).toContainText(/Publier la version \d+/);
    await dialog.getByRole('button', { name: 'Publier' }).click();
    await expect(page.getByText(/Version \d+ publiée/)).toBeVisible();
    await expect(page.getByText('Publiée', { exact: true })).toBeVisible();
    await expect(page.getByRole('spinbutton').first()).toHaveValue(value);
  });

  test('les résultats détaillés sont exportés en Excel', async ({ page }) => {
    await page.getByRole('link', { name: 'Exports' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Télécharger' }).first().click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^resultats-observations-\d{4}-\d{2}-\d{2}\.xlsx$/);
    expect(await download.failure()).toBeNull();
    const file = await download.path();
    const { statSync } = await import('fs');
    expect(statSync(file).size).toBeGreaterThan(5000);
  });

  test('la déconnexion demande une confirmation', async ({ page }) => {
    await page.getByRole('button', { name: 'Mon compte' }).click();
    await page.getByRole('menuitem', { name: 'Se déconnecter' }).click();
    const dialog = page.locator('.swal2-popup');
    await expect(dialog).toContainText('Se déconnecter ?');
    await dialog.getByRole('button', { name: 'Se déconnecter' }).click();
    await expect(page.getByRole('heading', { name: 'Connexion' })).toBeVisible();
  });
});
