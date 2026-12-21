import type { DocDef, TermDef } from './types';
import type { Flags } from './state';

export const CHAPTERS = ['', 'INCIDENT', 'DARK CORRIDORS', 'CONTAINMENT', 'POWER FAILURE', 'NO WAY BACK', 'FINAL EVACUATION'];

export const DOCS: Record<string, DocDef> = {
  lounge_note: { id: 'lounge_note', title: 'Handwritten note', style: 'handwritten', body: 'Mara —\nif you wake up before I\'m back: DON\'T go to the lift. The alarms were a drill for the first ten minutes, then they weren\'t.\nKeep your light on. Keep your eyes on it.\nI\'m trying the Records Archive. I need a Level-1 card — Tom left his on his desk in the office.\n— Ellis' },
  office_memo: { id: 'office_memo', title: 'MEMO — Sector A Staff', from: 'Admin Office', date: '14 NOV 21:02', style: 'memo', body: 'All Sector A staff: transfer of the statue "SCP-173" from Cell 7 to the Anomaly Test Lab (Sector B) is scheduled for 21:30 tonight. Non-essential staff are to remain in their sections.\nThe Director has personally asked that nobody enters the lift alone.\nReminder: server room maintenance credentials are kept in the Records Archive, bottom shelf, NOT on a sticky note on a monitor, Janice.' },
  meeting_minutes: { id: 'meeting_minutes', title: 'Minutes — Containment Review', from: 'Dr. Ames', date: '14 NOV 18:40', style: 'report', body: 'Agenda: Cell 7 containment degradation.\n— Maintenance reports hairline fractures in Cell 7 door seals.\n— Dr. Ames recommends moving the sculpture to the Test Lab for inspection. Director approves, over objection by Security.\n— Security reminds everyone: "Three people, constant eye contact, no exceptions. We blink in shifts."\n— Action: Mr. Okafor to prepare the freight lift for transport.' },
  director_diary: { id: 'director_diary', title: 'Director\'s Diary', from: 'L. Hargrove', date: '14 NOV 20:55', style: 'handwritten', body: 'They think I don\'t see what the transfer is about. Budget review in the morning. A moving crew means a moving target — and a moving target means somebody takes the fall.\nI put the old evacuation protocol in my safe. Second half of the combination is in the server maintenance log; I can\'t be trusted with numbers anymore, apparently.\nGod, I hate this building.' },
  evac_protocol: { id: 'evac_protocol', title: 'EVACUATION PROTOCOL — REV 6', from: 'Site Command', style: 'report', body: 'In the event of total containment failure:\n1. Staff proceed to the Evacuation Sector (E) by the SERVICE ROUTE: Sector A exit → Service Hall → Research → Freight Lift → Containment → Emergency Corridor → Engineering.\n2. Level-4 clearance is required for Sector D. Level-2 for the Sector A exit.\n3. The Evacuation Sector is on BACKUP POWER ONLY. Engineering must start the backup generator: three heavy-duty fuses, breaker bank B cold-start sequence.\n4. The outer gate needs the Evacuation Key, the airlock override code and BOTH pressure release levers released at once. Two people, 25 seconds.\n5. Do not open any door you cannot see through.' },
  recep_log: { id: 'recep_log', title: 'Reception log', from: 'Front desk', date: '14 NOV 21:31', style: 'log', body: '21:28 — Lights flicker. Intercom: "Containment alert".\n21:31 — Lift is making a noise. Nobody inside. Called Security. Line dead.\n21:33 — Heard shouting from the corridor. Locked myself in the counter. It\'s very quiet now.\nI keep thinking: if I stop looking at the door, will it be open?' },
  srv_credentials: { id: 'srv_credentials', title: 'IT — Maintenance credentials', from: 'IT Dept.', style: 'memo', body: 'SERVER ROOM TERMINAL\nuser: maint\npassword: ORION-7\n(rotated quarterly — do not email)\n\nNote at the bottom, in pen: "Director wants the safe re-keyed. He gave me the FIRST half: 58. Second half I put in the maintenance log on the terminal. Burn this."' },
  safe_note_a: { id: 'safe_note_a', title: 'Sticky note', style: 'handwritten', body: 'Director\'s safe\nfirst two digits: 58\nthe rest: server maintenance log' },
  archive_incident: { id: 'archive_incident', title: 'Incident Report 173-A', from: 'Records', style: 'report', body: 'SCP-173: Euclid → Keter, reclassified 21:34.\nCauses of reclassification: (1) observed movement over distances of 10+ m in the interval of a single blink; (2) it has learned to wait.\nObservation protocol: never fewer than three observers. Blinks must be called out loud and staggered.\nFurther note: the thing does not like corners with a view of two doors. Neither should you.' },
  security_log: { id: 'security_log', title: 'Security Post A — shift log', from: 'Sgt. Rooney', date: '14 NOV 21:36', style: 'log', body: '21:34 — Cell 7 reports: door sealed, statue GONE. Nobody saw it leave.\n21:35 — Two of ours down in the service corridor. Faces turned toward the south shutter.\n21:36 — Locking down the access system. Shutting the Director in. (He wanted to go to the lift.) If someone reads this: the card you need for the Sector A exit is in his safe. I\'m taking the radio and going to the corridor.' },
  maint_sheet: { id: 'maint_sheet', title: 'Junction J-7 — Reroute Sequence', from: 'Maintenance', style: 'memo', body: 'To free the RISER SHUTTER (R-2) from isolation:\nSW1 ▲ UP\nSW2 ▼ DOWN\nSW3 ▲ UP\nSW4 ▲ UP\nSW5 ▼ DOWN\nSW6 ▼ DOWN\nThen press APPLY. If the lamps do not go green, flip all back and try again. DO NOT do this with your back to the hall.' },
  junction_note: { id: 'junction_note', title: 'Scratched on the panel', style: 'handwritten', body: 'it comes down the hall when the lights flicker\nthree steps and you hear it\nkeep your eyes on it even if they burn' },
  staff_email: { id: 'staff_email', title: 'E-mail printout', from: 'Dr. Ames → Dr. Ruiz', date: '14 NOV 17:12', style: 'memo', body: 'Locker L-04 in the Anomaly Test Lab is mine; everything of value is in there, including my Level-3 card (they never give us spares). Combination is on the whiteboard in Lab 1 — yes, I know, I know. Please don\'t take the card to lunch like last time.' },
  store_inventory: { id: 'store_inventory', title: 'Inventory sheet — Equipment Store', style: 'log', body: 'Heavy-duty fuse (generator, 250 A): 3 issued → Store, Guard Room C, Engineering Workshop.\nBatteries (flashlight), box of 12: 2 remaining.\nCrowbar: Engineering Workshop.\nSigned out: lens cleaner, tape, 1 sculpture crate (empty).' },
  staff_diary: { id: 'staff_diary', title: 'Personal diary — Dr. Ruiz', style: 'handwritten', body: 'They made us transfer it by hand. By HAND. I carried the foot of the crate and kept counting my blinks like a child.\nIt moved when Pete sneezed. I\'m writing this in the locker so nobody has to see my face.' },
  lab_board: { id: 'lab_board', title: 'Whiteboard — Lab 1', style: 'handwritten', body: 'SUN: calibrate spectrometer\nMON: cultures\nTUE: inventory (L-04 → Ames\' birthday: 26.04. I\'m not saying it again.)\nWED: —\nlocker code L-04: 2 6 0 4' },
  lab_notes: { id: 'lab_notes', title: 'Test Log — Lab 2', style: 'report', date: '14 NOV', body: 'Sculpture subjected to: infrared, thermal imaging, high-speed camera (2000 fps).\nResult: footage shows nothing. Not a blur. Nothing. One frame it stands in the corner; the next it stands in front of the lens.\nConclusion: observation is not a method, it is a lease.' },
  med_report: { id: 'med_report', title: 'Medical report — 3 casualties', from: 'Nurse Patel', style: 'report', body: 'All three found with the same injury: cervical fracture, an instant and clean one. No defensive wounds.\nThe survivors will not close their eyes. One of them has torn his eyelid trying to keep it open.\nPlease remember: you may blink. You must. It\'s just that it needs to be you who chooses when.' },
  proc_log: { id: 'proc_log', title: 'Processing hall — shift note', style: 'log', body: 'Hall is an echo chamber; you hear it before you see it — a scrape like a sack of gravel dragged across concrete. If the sound stops, it\'s behind you.\nFreight lift to Sector C is behind the lobby. Needs a Level-3 card. Lift is slow. It will not be slower than the thing.' },
  elevator_notice: { id: 'elevator_notice', title: 'NOTICE — FREIGHT LIFT', style: 'memo', body: 'The freight lift to Sector C requires Level-3 clearance.\nThe emergency STAIRWELL (door K) has been disabled after the 2019 incident. The stairwell cannot be used.\n(Stairwell note, in pen: "It can use it.")' },
  gate_log: { id: 'gate_log', title: 'Gate log', style: 'log', body: 'Containment gate. Staff airlock — two doors never open together.' },
  guard_last: { id: 'guard_last', title: 'Guard — last entry', from: 'Pvt. Novak', style: 'handwritten', body: 'I counted. I held my eyes open for 40 minutes. Then the lights flickered and I\'m on the floor.\nIf you find this: the duty code for the control room is on a sticky note in the Observation Gallery. The sculpture came out of Cell 7 through the east wall... but it left the chamber door open for us. It wants us to follow.' },
  tech_note: { id: 'tech_note', title: 'Technical note', style: 'memo', body: 'Panel room: do not open breaker 4.' },
  cell_scrawl: { id: 'cell_scrawl', title: 'Scratched into the wall', style: 'handwritten', body: 'DON\'T BLINK\nDON\'T BLINK\ndon\'t\nit reads you by your eyelids' },
  guard_note: { id: 'guard_note', title: 'Guard post — note', style: 'memo', body: 'Locker 3 — spare fuse for the generator (Engineering asked for it, nobody ever collected).\nBatteries: left shelf.' },
  chamber_log: { id: 'chamber_log', title: 'Chamber camera log', style: 'log', body: '21:34:12 — Door seal alarm.\n21:34:13 — Camera 7 feed: SCP-173 present. Three observers.\n21:34:14 — Power fluctuation. Camera 7 feed: empty chamber.\n21:34:15 — Observer 2 neck fracture (reported).\n21:34:17 — Door 7 forced open from INSIDE.' },
  obs_note: { id: 'obs_note', title: 'Sticky note', style: 'handwritten', body: 'Control room duty code (changed today):\n7 2 9 1\n— don\'t leave it on the monitor again, Pete' },
  breach_order: { id: 'breach_order', title: 'BREACH ORDER — Site Command', from: 'Site Command', style: 'report', body: 'SECTOR C: Total containment failure. All sector staff proceed to evacuation.\nBackup power must be started manually in Engineering (D). When it starts, the site will enter automatic lockdown. All blast doors in the generator hall will seal. This is by design. The service duct is reachable through maintenance hatch H-12 in the ventilation plant.\nTake a crowbar. The hatch will be corroded.' },
  emg_log: { id: 'emg_log', title: 'Emergency corridor — wall note', style: 'handwritten', body: 'D-tunnel is the only way to Engineering. It was already cracked in 2017. If the generators ever start, DON\'T stand in the tunnel.' },
  eng_log: { id: 'eng_log', title: 'Engineering — foreman\'s log', style: 'log', body: 'Generator needs 3 heavy-duty fuses (250 A), one in each slot on the panel, THEN the start lever.\nBefore that the breaker bank B in the switchgear room must be cold-started in the right order. Sequence is on the clipboard in there.\nHatch H-12 in the vent plant: corroded. Use the crowbar.' },
  startup_seq: { id: 'startup_seq', title: 'Breaker Bank B — cold start', from: 'Engineering', style: 'memo', body: 'COLD START SEQUENCE:\nB1 ON\nB2 ON\nB3 OFF\nB4 ON\nB5 OFF\nB6 OFF\nB7 ON\nB8 ON\nThen apply. Green lamps = ready for generator.' },
  serv_log: { id: 'serv_log', title: 'Scrap of paper', style: 'handwritten', body: 'long. narrow. no corners. no cover.\nrun when you\'re sure it\'s still in the doorway.\nit moves the second you\'re not looking at it. it MOVES.' },
  evac_log: { id: 'evac_log', title: 'Evac corridor — last radio log', style: 'log', date: '14 NOV 22:15', body: 'It came from the ventilation lines. I don\'t know how. Nobody was looking.\nPillars every 12 m. Use them: it can\'t see you, but you can see it past the edge.\nGate key is in the Last Security Post. The airlock needs the override code the guard wrote down.' },
  barracks_note: { id: 'barracks_note', title: 'Barracks — whiteboard', style: 'handwritten', body: 'We\'re waiting for the Foundation recovery team.\nIf you are reading this and it\'s dark — go to the guard post, take the key, GO.' },
  guard_final: { id: 'guard_final', title: 'Gate duty card', from: 'Last Security Post', style: 'memo', body: 'OUTER GATE PROCEDURE\n1. Evacuation Key into the slot.\n2. Override keypad: 0 4 5 1\n3. Both pressure release levers, A and B, pulled within 25 seconds. Two people. If you are alone: run.\n4. Airlock must be unsealed from the Last Security Post terminal first.' },
};

export const TERMS: Record<string, TermDef> = {
  t_recep: { id: 't_recep', title: 'RECEPTION INFORMATION TERMINAL', pages: [
    { id: 'notice', title: 'ACTIVE NOTICE', body: 'CONTAINMENT ALERT — LEVEL RED\nSite-19 is in lockdown. Sector A staff: remain in place.\nAccess control: OFFLINE (power fault). Electronic locks engaged.\nBackup power: not started.' },
    { id: 'dir', title: 'DIRECTORY', body: 'A  ADMINISTRATION  Lounge · Office · Conference · Director · Archive · Server Room · Security Post\nAB SERVICE         Service Hall (40 m) · Maintenance · Riser\nB  RESEARCH        Atrium · Labs · Medical · Process Hall · Freight Lift\nC  CONTAINMENT     Gate · Spine · Cells · Chamber 7 · Observation Post\nD  ENGINEERING     Generators · Switchgear · Workshop · Vent Plant\nE  EVACUATION      Access · Corridor · Guard Post · Airlock · Yard' },
    { id: 'route', title: 'EVACUATION ROUTE', body: 'Evacuation is via Sector E. The shortest passable path is the SERVICE ROUTE:\n  A exit (L2) → Service Hall → Research → Freight Lift (L3) → Containment → Emergency Corridor (L4) → Engineering → Service Duct → E.\nRequired: Level-1 for the Archive. Server Room login: see IT.' },
  ] },
  t_server: { id: 't_server', title: 'SERVER ROOM — MAINTENANCE', login: { password: 'ORION-7', hint: 'user: maint · password in IT credentials sheet' }, pages: [
    { id: 'status', title: 'SYSTEM STATUS', body: 'POWER ....... EMERGENCY\nACCESS CTRL . OFFLINE\nNETWORK ..... DEGRADED\nCAMERAS ..... 14/38 ONLINE' },
    { id: 'maint', title: 'MAINTENANCE LOG', body: '14 NOV 19:02 — Director\'s safe reset. As requested: second half of combination is 31. (First half given to him on paper.)\n14 NOV 20:11 — Server rack 4 fan replaced.\n14 NOV 21:34 — Access control watchdog tripped. Manual restore required.' },
    { id: 'mail', title: 'MAIL', body: 'FROM: Sgt. Rooney\nSUBJECT: re-enable after the breach\nOnce access control is restored from the Server Room console, doors in the Security Post and the Director\'s Office will respond again. The Director is in there. He is fine. He is the only one who is.' },
  ], actions: [{ label: 'RESTORE ACCESS CONTROL', flag: 'accessRestored', msg: 'ACCESS CONTROL RESTORED — electronic locks in Sector A responding.', sound: 'power_up' }] },
  t_security: { id: 't_security', title: 'SECURITY POST A — CCTV & LOG', cams: ['cam_corr', 'cam_recep', 'cam_hall'], pages: [
    { id: 'log', title: 'EVENT LOG', body: '21:34 SCP-173 containment breach (Cell 7).\n21:35 Two units lost — Service Hall south shutter.\n21:36 Sector A access system locked by operator.\nNOTE: CCTV watching counts. If you can see it on a monitor, it is as good as looking.' },
    { id: 'routes', title: 'ROUTES', body: 'Sector A exit (Level-2) leads to the 40 m Service Hall. At the far end the riser shutter is isolated: use the Junction J-7 in the Maintenance Room (north side of the hall).' },
  ] },
  t_lab: { id: 't_lab', title: 'LAB 1 TERMINAL', pages: [
    { id: 'rep', title: 'TEST SCHEDULE', body: 'Sample vault is sealed (welded after 19:00 incident). Window: reinforced glass.\nDO NOT LEAVE THE VAULT UNOBSERVED. (Vault camera: offline.)' },
    { id: 'lockers', title: 'LOCKER POLICY', body: 'Reminder: lab lockers use 4-digit combinations. Do NOT write them on the whiteboard.' },
  ] },
  t_control: { id: 't_control', title: 'CENTRAL OBSERVATION POST', cams: ['cam_spine', 'cam_173', 'cam_gen', 'cam_serv'], pages: [
    { id: 'breach', title: 'BREACH LOG', body: 'SCP-173 chamber: EMPTY. Door 7 forced from the inside.\nLast known direction: Service Hall (Sector AB).\nSite Command: evacuate via Engineering. Backup generator: manual start.' },
    { id: 'power', title: 'POWER STATUS', body: 'MAIN GRID ........ DOWN\nBACKUP GENERATOR . OFFLINE\nREQUIRED: 3 × 250 A fuse · BREAKER BANK B (cold start) · START LEVER\nLOCATIONS (last inventory): Equipment Store, Guard Room C, Engineering Workshop.' },
    { id: 'route', title: 'EMERGENCY ROUTE', body: 'Cell 3 (east door) → Emergency Corridor → D-Tunnel (L4) → Generator Hall.\nThe corridor is not rated for sprinting. It was never rated for anything.' },
  ] },
  t_work: { id: 't_work', title: 'ENGINEERING WORKSHOP TERMINAL', pages: [
    { id: 'map', title: 'MAINTENANCE MAP', body: 'Generator Hall (D1) — south door: Service Duct (SEALED on lockdown)\nVent Plant (D4) — south wall: MAINTENANCE HATCH H-12 → Service Duct (52 m, narrow) → Evacuation Access.' },
    { id: 'lock', title: 'LOCKDOWN BEHAVIOUR', body: 'When backup power starts, the generator hall will go into automatic lockdown. The D-Tunnel is expected to collapse (known structural defect). Use hatch H-12 with a crowbar.' },
  ], actions: [{ label: 'MARK H-12 ON MAP', flag: 'knowsHatch', msg: 'Route marked: Vent Plant → hatch H-12 → Service Duct.' }] },
  t_access: { id: 't_access', title: 'EVACUATION CHECKPOINT — ACCESS CONTROL', pages: [
    { id: 'info', title: 'CHECKPOINT', body: 'Backup power: ONLINE.\nPlease present a Level-4 keycard and verify identity to open the corridor door.\nThe evacuation corridor is 40 m long. Do not run. (Please run.)' },
  ], actions: [{ label: 'VERIFY IDENTITY (LEVEL 4)', flag: 'identityVerified', requires: ['item:card4', 'backupPower'], msg: 'IDENTITY VERIFIED — corridor door unlocked.', sound: 'beep_ok' }] },
  t_guard: { id: 't_guard', title: 'LAST SECURITY POST', pages: [
    { id: 'status', title: 'GATE STATUS', body: 'AIRLOCK 4: SEALED\nOUTER GATE: LOCKED\nPRESSURE: 1.4 bar\nOperator note: "I put the gate key in the desk drawer and the override code on the duty card. If nobody comes, I\'m going out the back."' },
  ], actions: [{ label: 'UNSEAL AIRLOCK 4', flag: 'airlockUnsealed', requires: ['backupPower'], msg: 'AIRLOCK 4 UNSEALED. The inner door will open.', sound: 'door_blast' }] },
};

export interface CamDef { id: string; label: string; pos: [number, number, number]; look: [number, number, number]; }
export const CAMS: Record<string, CamDef> = {
  cam_corr: { id: 'cam_corr', label: 'CAM A-03 MAIN CORRIDOR', pos: [54.8, 2.7, 19.1], look: [10, 1.2, 20] },
  cam_recep: { id: 'cam_recep', label: 'CAM A-01 RECEPTION', pos: [5.2, 4.2, 23.2], look: [16, 0.5, 34] },
  cam_hall: { id: 'cam_hall', label: 'CAM AB-02 SERVICE HALL', pos: [94.8, 2.7, 19.4], look: [58, 1.2, 20.4] },
  cam_spine: { id: 'cam_spine', label: 'CAM C-01 SPINE', pos: [146, 5.1, 53.4], look: [145, 0.8, 114] },
  cam_173: { id: 'cam_173', label: 'CAM C-07 CHAMBER 7', pos: [170.5, 5.3, 90], look: [156, 0.5, 102] },
  cam_gen: { id: 'cam_gen', label: 'CAM D-02 GENERATOR HALL', pos: [182, 6.5, 46], look: [200, 0.5, 72] },
  cam_serv: { id: 'cam_serv', label: 'CAM D-05 SERVICE DUCT', pos: [181.4, 2.5, 94], look: [226, 1.4, 94.2] },
};

export const PUZZLES = {
  junction: { title: 'JUNCTION PANEL J-7', labels: ['SW1', 'SW2', 'SW3', 'SW4', 'SW5', 'SW6'], solution: '101100', flag: 'junctionFixed', ok: 'SHUTTER R-2 POWERED — riser is open.', hint: 'Set switches (▲ up / ▼ down), then APPLY.' },
  breakers: { title: 'BREAKER BANK B', labels: ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8'], solution: '11010011', flag: 'breakersSet', ok: 'COLD START SEQUENCE ACCEPTED — generator ready.', hint: 'ON = up. Follow the cold start sequence.' },
  aircode: { title: 'AIRLOCK OVERRIDE', code: '0451', flag: 'airCodeOk', ok: 'OVERRIDE ACCEPTED.' },
};

export interface ObjDef { id: string; ch: number; text: string; done: (f: Flags) => boolean; }
export const OBJECTIVES: ObjDef[] = [
  { id: 'o1', ch: 1, text: 'Get out of the Staff Lounge and find out what happened', done: (f) => f.has('leftLounge') },
  { id: 'o2', ch: 1, text: 'Find a Level-1 keycard (Open Office)', done: (f) => f.has('item:card1') },
  { id: 'o3', ch: 1, text: 'Search the Records Archive for the server credentials', done: (f) => f.has('read:srv_credentials') },
  { id: 'o4', ch: 1, text: 'Log in to the Server Room terminal and restore access control', done: (f) => f.has('accessRestored') },
  { id: 'o5', ch: 1, text: "Open the Director's safe (find both halves of the combination)", done: (f) => f.has('safeOpen') },
  { id: 'o6', ch: 1, text: 'Use the Level-2 card on the Sector A exit', done: (f) => f.has('dopen:d_exitA') },
  { id: 'o7', ch: 2, text: 'Cross the Service Hall — free the riser shutter at Junction J-7 (Maintenance Room)', done: (f) => f.has('junctionFixed') },
  { id: 'o8', ch: 2, text: 'Reach the Research Sector decontamination airlock', done: (f) => f.has('inResearch') },
  { id: 'o9', ch: 2, text: 'Find Level-3 clearance (Anomaly Test Lab — locker L-04)', done: (f) => f.has('item:card3') },
  { id: 'o10', ch: 2, text: 'Take the Freight Lift to Sector C', done: (f) => f.has('inC') },
  { id: 'o11', ch: 3, text: 'Find the control room duty code (Observation Gallery)', done: (f) => f.has('read:obs_note') },
  { id: 'o12', ch: 3, text: 'Recover the Level-4 keycard from the Central Observation Post', done: (f) => f.has('item:card4') },
  { id: 'o13', ch: 3, text: 'Take Cell 3 → Emergency Corridor and open the Sector D door (Level 4)', done: (f) => f.has('dopen:d_emgE') },
  { id: 'o14', ch: 4, text: 'Find the three heavy-duty fuses (Store · Guard Room · Workshop)', done: (f) => f.has('fusesAll') },
  { id: 'o15', ch: 4, text: 'Cold-start breaker bank B in the Switchgear Room', done: (f) => f.has('breakersSet') },
  { id: 'o16', ch: 4, text: 'Insert the three fuses and pull the generator start lever', done: (f) => f.has('backupPower') },
  { id: 'o17', ch: 5, text: 'LOCKDOWN — find another way. Pry hatch H-12 open in the Ventilation Plant (crowbar)', done: (f) => f.has('dopen:d_hatch') },
  { id: 'o18', ch: 5, text: 'Run the Service Duct to the Evacuation Checkpoint', done: (f) => f.has('inE') },
  { id: 'o19', ch: 6, text: 'Verify your identity at the Access Control terminal', done: (f) => f.has('identityVerified') },
  { id: 'o20', ch: 6, text: 'Recover the Evacuation Key from the Last Security Post', done: (f) => f.has('item:evackey') },
  { id: 'o21', ch: 6, text: 'Unseal Airlock 4 at the Last Security Post terminal', done: (f) => f.has('airlockUnsealed') },
  { id: 'o22', ch: 6, text: 'At the airlock: insert the key and enter the override code (0451)', done: (f) => f.has('keyIn') && f.has('airCodeOk') },
  { id: 'o23', ch: 6, text: 'Pull BOTH pressure levers within 25 seconds', done: (f) => f.has('gateOpen') },
  { id: 'o24', ch: 6, text: 'Get out', done: (f) => f.has('ended') },
];

export const SUBS = {
  radio1: ['SGT. ROONEY', '…—ost A, anyone? Mara, if that\'s you — containment breach in C. It\'s out. Do not lose eye contact, I repeat do not—'],
  radio1b: ['SGT. ROONEY', '—Level-1 card is in the office. Archive, then Server Room. Get that access control up. Keep your light on. —krrk—'],
  first: ['', 'The lamp at the far end of the hall is out. Something pale is standing under it.'],
  pa1: ['FACILITY PA', 'ATTENTION. CONTAINMENT. FAILURE. IN. SECTOR. C. ALL PERSONNEL. PROCEED. TO. EVACUATION. SECTOR. E.'],
  lab: ['', 'Behind the glass of the sample vault — a shape that wasn\'t there before.'],
  control: ['CONTROL', 'This is Central Control — if anyone is on the line, the generator in Engineering is the only way out. Three fuses. We can\'t… —krrk—'],
  gen: ['SITE COMMAND', 'Backup generator is online. LOCKDOWN ENGAGED. Hatch H-12. You have to — —krrk—'],
  ecorr: ['ROONEY (RADIO)', 'Gate is on the far side. The key is in the guard post. Don\'t— don\'t look away from—'],
  end: ['', 'Cold air. The sky. Behind you, the gate closes.'],
};
