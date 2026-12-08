import fs from 'fs';
import { randomUUID } from 'crypto';
import { API, AUTH_FILE, fixtures } from './fixtures';

// A device sends a closed observation made offline, as the mobile application does, so that the
// administration has a session to show
const json = async (response: Response) => {
  if (!response.ok) throw new Error(`${response.url}: ${response.status} ${await response.text()}`);
  return response.json();
};

export default async () => {
  await fetch(`${API}/auth`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: fixtures.adminEmail }),
  });
  const verified = await fetch(`${API}/auth/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: fixtures.adminEmail, code: fixtures.otp }),
  });
  const token = verified.headers.get('token');
  if (!token) throw new Error('The end-to-end server refused the login: start it with npm run e2e:server');

  // Session of the browser for the tests, as after a login (the login screen has its own test,
  // since the server limits the number of codes tried in 10 minutes)
  const user = await verified.json();
  fs.writeFileSync(
    AUTH_FILE,
    JSON.stringify({
      cookies: [],
      origins: [
        {
          origin: 'http://localhost:5180',
          localStorage: [
            { name: 'accessToken', value: token },
            { name: 'user', value: JSON.stringify(user) },
          ],
        },
      ],
    }),
  );
  const auth = { Authorization: `Bearer ${token}` };

  const grid: any[] = await json(await fetch(`${API}/competence`, { headers: auth }));
  const checklist: any[] = await json(await fetch(`${API}/checklist-items`, { headers: auth }));
  const ruleSets: any[] = await json(await fetch(`${API}/pdp/rule-sets`, { headers: auth }));
  const ruleSet = ruleSets.find((item) => item.status === 'PUBLISHED');
  const coaches: any[] = await json(await fetch(`${API}/coach`, { headers: auth }));
  const coach = coaches.find((item) => item.email === fixtures.coachEmail);

  const now = new Date();
  const start = new Date(now.getTime() - 50 * 60 * 1000);
  const ids = { teacher: randomUUID(), session: randomUUID(), pdp: randomUUID() };
  const questions = grid.flatMap((competence) => competence.questions);
  const { schoolKey } = JSON.parse(fixtures.qr);

  await json(
    await fetch(`${API}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', token: schoolKey },
      body: JSON.stringify({
        model: 'playwright',
        deviceId: 'playwright-device',
        apiLevel: 34,
        lastPulledAt: Date.now(),
        changes: {
          teachers: [
            {
              id: ids.teacher,
              name: 'Jean',
              surname: 'MUTOMBO',
              sex: 'M',
              subject: 'Français',
              school_id: fixtures.schoolId,
              created_at: now,
            },
          ],
          sessions: [
            {
              id: ids.session,
              session_status: 'COMPLETED',
              coach_id: coach.id,
              school_id: fixtures.schoolId,
              teacher_id: ids.teacher,
              subject: 'Français',
              observer_function: 'INSPECTOR',
              suggested_appreciation: 'GOOD',
              appreciation: 'GOOD',
              advice: 'Encourager la lecture à voix haute',
              signed_place: 'Kinshasa',
              observation_started_at: start,
              observation_ended_at: now,
              completed_at: now,
              created_at: start,
            },
          ],
          answers: questions.map((question) => ({
            id: randomUUID(),
            session_id: ids.session,
            question_id: question.id,
            not_applicable: 0,
            value: question.type === 'YES_NO' ? 1 : 3,
            created_at: now,
          })),
          competenceScores: grid
            .filter((competence) => competence.has_global_score)
            .map((competence) => ({
              id: randomUUID(),
              session_id: ids.session,
              competence_id: competence.id,
              suggested_value: 4,
              value: 4,
              created_at: now,
            })),
          documentations: checklist.map((item) => ({
            id: randomUUID(),
            session_id: ids.session,
            checklist_item_id: item.id,
            answer: 1,
            filled_in_phase: 'PREPARATION',
            created_at: start,
          })),
          observationNotes: [
            {
              id: randomUUID(),
              session_id: ids.session,
              noted_at: start,
              content: 'Lecture en groupes',
              created_at: start,
            },
          ],
          pdps: [
            {
              id: ids.pdp,
              session_id: ids.session,
              rule_set_id: ruleSet.id,
              rule_set_version: ruleSet.version,
              status: 'VALIDATED',
              validated_at: now,
              diagnostic: '[]',
              created_at: now,
            },
          ],
          pdpObjectives: [
            {
              id: randomUUID(),
              pdp_id: ids.pdp,
              question_id: questions[0].id,
              category: 'CONSOLIDATE',
              rank: 1,
              objective: 'Objectif de lecture',
              actions: 'Lire chaque jour',
              indicator: 'Fluidité',
              due_date: '2027-01-31',
              origin: 'GENERATED',
              created_at: now,
            },
          ],
        },
      }),
    }),
  );
};
