/**
 * Training text added after Feb 2026 that is not Mathew's original material
 * (bot or Lovable rewrites). Hidden from reps in the UI only. Rows stay in the
 * database untouched (job #1240, Dec 1 2026). To show one again, remove its id.
 */
export const HIDDEN_LESSON_IDS = new Set<string>([
  'f74fb87a-b179-439d-a7ba-ea9ed7ed4b9d', // Backyard Pitch & Environmental Close
]);
export const HIDDEN_DRILL_IDS = new Set<string>([
  '6376762f-969b-4579-8e5a-46be1faf96b5', // Just leave me a card.
  'e91dfa5f-ef70-4337-8a6f-859d701e97ff', // Moneys tight right now.
  '2529aa6e-d11b-4af3-883b-f302989d9840', // Its too expensive.
  '0686a434-5956-494c-ae50-0f99a50bbdf1', // I need to talk to my spouse first.
  '1a0b680f-9f4c-4923-a790-5e1d079d1440', // My spouse takes care of it.
  'c4f556e7-9cde-4c18-8b3a-8c9f770ca6b3', // I already have a company.
  '082d4b15-4f48-4e98-b676-f0091de9c59f', // Im good, no thanks.
  '843f3477-7fa1-4d48-b54b-d1ace8863e65', // Nows not a good time.
  '550780b9-8c51-4481-9f88-a7d9553ad068', // We dont have any bugs.
  '810f894c-fdfa-4034-bddb-8af5ecab5b25', // Is this a contract?
]);
export const HIDDEN_SCRIPT_IDS = new Set<string>([
  '0f7f7e35-f35a-421f-a0db-71e600f2915f', // The Formula: Yes → Address → Close
  'a7fdc551-d526-418b-9be8-dee85164bc06', // Mice & Rats Treatment
  '441fbd77-56da-49d7-9a67-d635744e71ac', // The Bridge
  '584aefe6-b13e-4106-ac14-fc6523aa3f99', // Alt Intro — 10-Second Opener
  'f830ff87-0a58-48cb-8cc8-ae0d8d4a6288', // Basic Pitch — Intro
  '88fc6272-c534-4a0c-bdc5-7855809bfe65', // Price Sheet Flow
  '3605c67e-d752-444b-a11c-24a976cdae51', // Body Language & Tonality
  '04a8caea-ea23-4bd2-ab77-6c6247dccf7e', // Buzz Phrases
  'a45b2ab1-8332-499d-8174-cc23211814f6', // Preemption Scripts
  '86f54d1e-cbe5-4386-b084-8bd613442495', // Leave Me a Card (escalation)
  'df489b28-b647-412c-9bf2-795367a53717', // Money (escalation)
  'c19c209e-fbca-463c-b30a-188f384a7edb', // Spouse (escalation)
  '6543c360-583e-4939-a88f-38fe33fb26d4', // Quick Brush-offs
  '3bf0d347-87f1-40c9-b827-20357e5ca126', // Switchover Playbook
  'a0de9769-c6b9-490e-8e93-fd057340ab9f', // Close Toolkit
  'fd02505b-84bd-454f-94e1-ba99f2340266', // Environmental Close (Backyard Pitch)
  '58cce120-3c86-42fb-8d7d-c1a09809be6a', // End of Price Sheet Close
  '0508643b-2677-4341-9d61-b916f5e83017', // Deep Soil Treatment (Flea/Tick)
  '9340c698-41b1-4d42-94f2-9b9a56680890', // De-Webbing Service
  '425cb84a-a43b-4722-a3e0-33c83c05b117', // Wasp/Hornet Removal
  '2e3a6f4b-4a00-4874-9979-951a41cedeb6', // The producer who left in good standing
  'a148bfdf-7a6e-4e5c-9782-5a4d527f561b', // Flip: I might have an internship
  '07a9a2ac-73a8-42c5-b53c-5e27a0f527b7', // Flip: Im not sure Im coming back
  'a2cf28ba-e4bf-4077-963c-ab91623e1e67', // The one who could run a team
  '612d5fea-a3f3-447d-a468-03a4b76b9e86', // The rookie who half-finished
]);

export function isHiddenLesson(id?: string | null) { return !!id && HIDDEN_LESSON_IDS.has(id); }
export function isHiddenDrill(id?: string | null) { return !!id && HIDDEN_DRILL_IDS.has(id); }
export function isHiddenScript(id?: string | null) { return !!id && HIDDEN_SCRIPT_IDS.has(id); }
