// The exercises and the ready-made workouts. Plain lists, easy to change.
//
// EXERCISES: start = plates for the very first time (a careful guess), big = longer rest (2 min instead of 1:15),
//            each = done one side at a time, body = no weights, like = good swaps, aka = other names a pasted workout may use.
//            off = cannot be done on this machine: hidden from the lists and swaps, kept so old workouts still open.
//            The moving picture with the same id is in stick.js.
// CARDIO:    the same, but counted in minutes: sets and mins are what it starts with.
// READY:     ready-made workouts to start from. A line is [exercise id, sets, reps].

const GROUPS = [['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['biceps', 'Biceps and forearms'], ['triceps', 'Triceps'], ['legs', 'Legs'], ['abs', 'Abs'], ['cardio', 'Cardio']];

const EXERCISES = {
  // Chest
  chestpress: { name: 'Chest press', group: 'chest', big: true, start: 4, gear: 'Seat, press handles', feel: 'Chest and the back of your arms', cues: ['Push', 'Slowly back'], like: ['pushup', 'pecfly'], aka: ['bench press', 'machine press', 'seated press'],
    how: ['Sit tall, back flat on the pad. Handles level with the middle of your chest.', 'Push out until your arms are almost straight.', 'Come back slowly until your hands are near your chest.'], care: 'Shoulders down and back, not up by your ears.' },
  pecfly: { name: 'Pec fly', group: 'chest', start: 2, gear: 'Seat, foam rollers', feel: 'Chest', cues: ['Together', 'Slowly open'], like: ['chestpress', 'pushup'], aka: ['chest fly', 'pec deck', 'fly', 'flys', 'flies'],
    how: ['Back flat on the pad. Elbows bent, just below shoulder height, forearms against the foam rollers.', 'Press the rollers together with your forearms, like hugging a barrel.', 'Open slowly. Stop when your elbows are level with your chest.'], care: 'Do not let the weight pull your arms behind you.' },
  dips: { name: 'Dips', off: true, note: 'Leaning forward', group: 'chest', big: true, body: true, gear: 'Dip bars', feel: 'Lower chest and the back of your arms', cues: ['Slowly down', 'Push up'], like: ['chestpress', 'pushup'], aka: ['chest dips', 'dip'],
    how: ['Hold yourself up on the bars, arms straight. Lean your chest forward.', 'Lower slowly until your upper arms are level with the floor.', 'Push back up.'], care: 'No deeper. Stop if your shoulder hurts.' },
  pushup: { name: 'Push-up', group: 'chest', body: true, gear: 'Floor', feel: 'Chest and the back of your arms', cues: ['Slowly down', 'Push up'], like: ['chestpress', 'pecfly'], aka: ['push-ups', 'push up', 'push ups', 'pushups', 'press-ups'],
    how: ['Hands a bit wider than your shoulders, body in one straight line.', 'Lower slowly until your chest is just above the floor.', 'Push the floor away until your arms are straight.'], care: 'Hips do not sag. Too hard? Do them on your knees.' },
  // Back
  dbrow: { name: 'Dumbbell row', group: 'back', body: true, dumb: true, each: 'arm', gear: 'One dumbbell, other hand on the seat', feel: 'Middle and sides of your back, biceps', cues: ['Pull', 'Slowly down'], like: ['closepull', 'pulldown'], aka: ['dumbbell rows', 'one-arm dumbbell row', 'single-arm dumbbell row', 'one-arm row'],
    how: ['Put one hand on the seat and lean forward, back flat. Dumbbell hangs from the other hand.', 'Pull it up to your hip, elbow close to your body.', 'Lower slowly. Finish one arm, then switch.'], care: 'Do not twist your body to get it up.' },
  pulldown: { name: 'Lat pulldown', note: 'Wide', group: 'back', big: true, start: 5, gear: 'High pulley, long bar', feel: 'Sides of your back, biceps', cues: ['Pull down', 'Slowly up'], like: ['closepull', 'vpulldown', 'dbrow'], aka: ['wide lat pulldown', 'wide grip lat pulldown', 'pulldown'],
    how: ['Sit facing the machine. Hold the bar a bit wider than your shoulders.', 'Lean back a little and pull the bar down to your upper chest.', 'Let it up slowly until your arms are straight.'], care: 'In front of your face, never behind your neck.' },
  vpulldown: { name: 'Lat pulldown', note: 'Close', group: 'back', big: true, start: 5, gear: 'High pulley, close handle', feel: 'Sides of your back, biceps', cues: ['Pull down', 'Slowly up'], like: ['closepull', 'pulldown', 'straightarm'], aka: ['close grip lat pulldown', 'close lat pulldown'],
    how: ['Sit facing the machine. Hold the close handle, palms facing each other.', 'Pull it to your upper chest, elbows close to your body.', 'Let it up slowly until your arms are straight.'], care: 'Do not swing your body to get it moving.' },
  closepull: { name: 'Lat pulldown', note: 'Underhand', group: 'back', big: true, start: 5, gear: 'High pulley, long bar, palms facing you', feel: 'Sides of your back, biceps', cues: ['Pull down', 'Slowly up'], like: ['vpulldown', 'pulldown', 'straightarm'], aka: ['underhand lat pulldown', 'reverse grip lat pulldown', 'supinated lat pulldown'],
    how: ['Sit facing the machine. Palms facing you, hands shoulder width apart.', 'Pull the bar to your upper chest, elbows down to your sides.', 'Let it up slowly until your arms are straight.'], care: 'Palms facing you. Do not swing to get it moving.' },
  straightarm: { name: 'Straight-arm pulldown', group: 'back', start: 3, gear: 'High pulley, bar', feel: 'Sides of your back', cues: ['Push down', 'Slowly up'], like: ['pulldown', 'closepull', 'vpulldown'], aka: ['straight arm lat pulldown'],
    how: ['Stand facing the machine, a step back. Arms almost straight, lean forward a little.', 'Push the bar down to your thighs without bending your arms.', 'Let it up slowly until your hands are at eye height.'], care: 'If your elbows start to bend, go lighter.' },
  row: { name: 'Seated low row', off: true, group: 'back', big: true, start: 5, gear: 'Low pulley, close handle', feel: 'Middle of your back, biceps', cues: ['Pull', 'Slowly back'], like: ['dbrow', 'closepull'], aka: ['seated row', 'low row', 'cable row', 'seated cable row', 'row'],
    how: ['Feet on the plate, knees slightly bent, back straight.', 'Pull the handle to your belly and squeeze your shoulder blades together.', 'Let it out slowly until your arms are straight.'], care: 'Do not round your back or lean far back.' },
  bentrow: { name: 'Bent-over cable row', group: 'back', big: true, start: 4, gear: 'Low pulley, bar', feel: 'Middle of your back, biceps', cues: ['Pull', 'Slowly down'], like: ['dbrow', 'closepull'], aka: ['bent over row', 'bent row'],
    how: ['Stand facing the machine, knees soft. Bend at your hips, back flat.', 'Pull the bar to your belly, elbows up and back.', 'Let it down slowly until your arms are straight.'], care: 'Your back stays flat and still the whole time.' },
  // Shoulders
  frontraise: { name: 'Cable front raise', off: true, group: 'shoulders', each: 'arm', start: 1, gear: 'Low pulley, single handle', feel: 'Front of your shoulder', cues: ['Lift', 'Slowly down'], like: ['dblateral'], aka: ['front raise'],
    how: ['Stand with your back to the machine, handle in one hand.', 'Lift your arm in front of you to shoulder height.', 'Lower slowly.'], care: 'Go light. No swinging.' },
  lateral: { name: 'Cable lateral raise', off: true, group: 'shoulders', each: 'arm', start: 1, gear: 'Low pulley, single handle', feel: 'Side of your shoulder', cues: ['Lift', 'Slowly down'], like: ['dblateral'], aka: [],
    how: ['Stand side-on. Hold the handle with the hand furthest from the machine.', 'Lift your arm out to the side, up to shoulder height.', 'Lower slowly.'], care: 'Go light. No swinging, shoulder stays down.' },
  upright: { name: 'Cable upright row', group: 'shoulders', start: 3, gear: 'Low pulley, bar', feel: 'Shoulders and the top of your back', cues: ['Pull up', 'Slowly down'], like: ['dblateral', 'dbrear'], aka: ['upright row'],
    how: ['Stand close to the machine, hands about hip width apart on the bar.', 'Pull the bar up along your body to your lower chest, elbows out.', 'Lower slowly.'], care: 'Elbows below your shoulders. Pinches? Swap it.' },
  shrug: { name: 'Cable shrug', group: 'shoulders', start: 5, gear: 'Low pulley, bar', feel: 'Top of your back, beside your neck', cues: ['Shoulders up', 'Slowly down'], like: ['dbrear', 'upright'], aka: ['shrug', 'shrugs'],
    how: ['Stand tall, bar in both hands, arms straight.', 'Lift your shoulders straight up toward your ears. Hold one second.', 'Lower slowly.'], care: 'Straight up and down, no rolling.' },
  reardelt: { name: 'Rear delt fly', off: true, group: 'shoulders', start: 1, gear: 'Seat, fly handles, facing the pad', feel: 'Back of your shoulders', cues: ['Open', 'Slowly back'], like: ['dbrear', 'dbrow'], aka: ['reverse pec deck'],
    how: ['Sit facing the pad, arms straight ahead, elbows slightly bent.', 'Open your arms out to the sides and squeeze the back of your shoulders.', 'Come back slowly.'], care: 'Go light. Do not lean back to help.' },
  dblateral: { name: 'Dumbbell lateral raise', group: 'shoulders', body: true, dumb: true, gear: 'Two light dumbbells', feel: 'Side of your shoulders', cues: ['Lift', 'Slowly down'], like: ['dbrear', 'upright'], aka: ['lateral raise', 'side raise', 'dumbbell side raise'],
    how: ['Stand tall, a dumbbell in each hand, elbows slightly bent.', 'Lift your arms out to the sides, up to shoulder height.', 'Lower slowly.'], care: 'Go light. No swinging, shoulders stay down.' },
  dbrear: { name: 'Dumbbell rear raise', group: 'shoulders', body: true, dumb: true, gear: 'Two light dumbbells', feel: 'Back of your shoulders', cues: ['Open', 'Slowly down'], like: ['dbrow', 'dblateral'], aka: ['reverse fly', 'rear delt', 'rear raise', 'bent-over dumbbell raise', 'dumbbell reverse fly', 'dumbbell rear delt fly'],
    how: ['Bend forward at your hips, back flat, dumbbells hanging down.', 'Open your arms out to the sides, elbows slightly bent.', 'Lower slowly.'], care: 'Go light. Your body stays still.' },
  // Biceps and forearms
  dbcurl: { name: 'Dumbbell curl', group: 'biceps', body: true, dumb: true, gear: 'Two dumbbells, palms facing up', feel: 'Biceps', cues: ['Curl up', 'Slowly down'], like: ['preacher', 'reversecurl'], aka: ['dumbbell curls', 'dumbbell biceps curl', 'dumbbell bicep curl'],
    how: ['Stand tall, elbows by your sides.', 'Curl both dumbbells up to your shoulders.', 'Lower slowly until your arms are straight.'], care: 'Do not lean back to get them up.' },
  dbwrist: { name: 'Dumbbell wrist curl', group: 'biceps', body: true, dumb: true, gear: 'Two light dumbbells, palms facing up', feel: 'Inside of your forearms', cues: ['Hands up', 'Slowly down'], like: ['reversecurl'], aka: ['forearm curl', 'dumbbell wrist curls'],
    how: ['Sit down, forearms on your thighs, hands past your knees, palms up.', 'Curl only your hands up.', 'Let them down slowly.'], care: 'Go light. Your forearms stay on your legs.' },
  preacher: { name: 'Preacher curl', group: 'biceps', start: 2, gear: 'Arm pad, curl bar', feel: 'Biceps', cues: ['Curl up', 'Slowly down'], like: ['dbcurl', 'reversecurl'], aka: ['preacher'],
    how: ['Sit with your upper arms flat on the pad.', 'Curl the bar up. Your elbows stay on the pad.', 'Lower slowly until your arms are almost straight.'], care: 'Never drop the last bit, it strains your elbows.' },
  cablecurl: { name: 'Standing cable curl', group: 'biceps', start: 3, gear: 'Low pulley, bar, palms facing up', feel: 'Biceps', cues: ['Curl up', 'Slowly down'], like: ['dbcurl', 'preacher'], aka: ['cable curl', 'biceps curl', 'bicep curl', 'curl', 'curls'],
    how: ['Stand tall, elbows by your sides.', 'Curl the bar up to your chest.', 'Lower slowly until your arms are straight.'], care: 'Palms up. Do not lean back to get it up.' },
  reversecurl: { name: 'Reverse curl', group: 'biceps', start: 2, gear: 'Arm pad, curl bar, palms facing down', feel: 'Top of your forearms, biceps', cues: ['Curl up', 'Slowly down'], like: ['dbcurl', 'preacher'], aka: ['reverse cable curl'],
    how: ['Sit like for a preacher curl, but with your palms facing down.', 'Curl the bar up with your wrists straight.', 'Lower slowly until your arms are almost straight.'], care: 'Palms down. Less weight than for normal curls.' },
  wristcurl: { name: 'Wrist curl', off: true, group: 'biceps', start: 2, gear: 'Low pulley, bar, palms facing up', feel: 'Inside of your forearms', cues: ['Hands up', 'Slowly down'], like: ['dbwrist'], aka: [],
    how: ['Sit down, forearms on your thighs, hands past your knees, palms up.', 'Curl only your hands up.', 'Let them down slowly.'], care: 'Palms up. Your forearms stay on your legs.' },
  // Triceps
  pushdown: { name: 'Triceps pushdown', group: 'triceps', start: 3, gear: 'High pulley, bar', feel: 'Back of your arms', cues: ['Push down', 'Slowly up'], like: ['overhead', 'pushup'], aka: ['pushdown', 'tricep pushdown', 'cable pushdown'],
    how: ['Stand facing the machine, elbows tight to your sides.', 'Push the bar down until your arms are straight.', 'Let it up slowly until your forearms are just above level.'], care: 'Only your forearms move.' },
  overhead: { name: 'Overhead cable extension', group: 'triceps', start: 2, gear: 'High pulley, rope or close handle', feel: 'Back of your arms', cues: ['Straighten', 'Slowly back'], like: ['pushdown', 'pushup'], aka: ['overhead extension', 'overhead triceps extension', 'overhead tricep extension'],
    how: ['Stand with your back to the machine, one foot forward, hands behind your head.', 'Straighten your arms up and forward.', 'Bend them back slowly. Your upper arms stay still.'], care: 'Belly tight, so your lower back does not arch.' },
  dipsup: { name: 'Dips', off: true, note: 'Upright', group: 'triceps', big: true, body: true, gear: 'Dip bars', feel: 'Back of your arms', cues: ['Slowly down', 'Push up'], like: ['pushdown', 'overhead'], aka: ['triceps dips', 'tricep dips', 'upright dips'],
    how: ['Hold yourself up on the bars, arms straight, body upright.', 'Lower slowly, elbows pointing back, until your upper arms are level with the floor.', 'Push back up.'], care: 'No deeper. Stop if your shoulder hurts.' },
  // Legs
  dbsquat: { name: 'Goblet squat', group: 'legs', big: true, body: true, dumb: true, gear: 'One dumbbell, held at your chest', feel: 'Thighs and backside', cues: ['Slowly down', 'Stand up'], like: ['splitsquat', 'legext'], aka: ['goblet squats', 'dumbbell squat', 'dumbbell squats'],
    how: ['Feet shoulder width. Hold one dumbbell upright against your chest.', 'Sit down slowly until your thighs are about level with the floor.', 'Stand up by pushing through your whole foot.'], care: 'Heels down, chest up, knees over your toes.' },
  dbrdl: { name: 'Dumbbell Romanian deadlift', group: 'legs', big: true, body: true, dumb: true, gear: 'Two dumbbells', feel: 'Back of your thighs and backside', cues: ['Slowly down', 'Stand tall'], like: ['legcurl', 'pullthrough'], aka: ['dumbbell rdl', 'dumbbell deadlift'],
    how: ['Stand tall, dumbbells at your thighs, knees slightly bent.', 'Push your hips back, slowly, until the back of your legs feels tight.', 'Push your hips forward and stand tall.'], care: 'Flat back the whole way. It is not a squat.' },
  splitsquat: { name: 'Split squat', group: 'legs', body: true, dumb: true, each: 'leg', gear: 'Two dumbbells, or none to start', feel: 'Thigh and backside of your front leg', cues: ['Slowly down', 'Stand up'], like: ['dbsquat', 'legext'], aka: ['split squats', 'lunge', 'lunges', 'dumbbell split squat'],
    how: ['Take a big step forward and stay there, back heel off the floor.', 'Lower slowly until your back knee is just above the floor.', 'Push up through your front foot. Finish one leg, then switch.'], care: 'Wobbly? No dumbbells, and hold on to the machine.' },
  calfone: { name: 'One-leg calf raise', group: 'legs', body: true, each: 'leg', gear: 'Floor, hold the machine for balance', feel: 'Calf', cues: ['Up', 'Slowly down'], like: ['calf'], aka: ['single-leg calf raise', 'one-leg calf raises', 'bodyweight calf raise'],
    how: ['Stand on one foot and hold the machine for balance.', 'Go up on your toes as high as you can. Hold one second.', 'Lower slowly. Finish one leg, then switch.'], care: 'Your knee stays almost straight.' },
  squat: { name: 'Cable squat', group: 'legs', big: true, start: 4, gear: 'Low pulley, handle at your chest', feel: 'Thighs and backside', cues: ['Slowly down', 'Stand up'], like: ['dbsquat', 'splitsquat', 'legext'], aka: ['squat', 'squats'],
    how: ['Stand a step back from the machine, feet shoulder width, handle at your chest.', 'Sit down slowly until your thighs are about level with the floor.', 'Stand up by pushing through your whole foot.'], care: 'Heels down, chest up, knees over your toes.' },
  rdl: { name: 'Cable Romanian deadlift', group: 'legs', big: true, start: 5, gear: 'Low pulley, bar', feel: 'Back of your thighs and backside', cues: ['Slowly down', 'Stand tall'], like: ['dbrdl', 'legcurl'], aka: ['romanian deadlift', 'rdl', 'cable rdl', 'deadlift', 'cable deadlift'],
    how: ['Stand tall, bar at your thighs, knees slightly bent.', 'Push your hips back, slowly, until the back of your legs feels tight.', 'Push your hips forward and stand tall.'], care: 'Flat back the whole way. It is not a squat.' },
  pullthrough: { name: 'Cable pull-through', group: 'legs', big: true, start: 4, gear: 'Low pulley, handle between your legs', feel: 'Backside and the back of your thighs', cues: ['Slowly down', 'Stand tall'], like: ['dbrdl', 'legcurl'], aka: ['pull through'],
    how: ['Stand with your back to the machine, feet wide, handle between your legs.', 'Push your hips back, slowly, with a flat back.', 'Push your hips forward, stand tall and squeeze your backside.'], care: 'Your hips do the work, not your arms.' },
  legext: { name: 'Leg extension', group: 'legs', start: 3, gear: 'Seat, leg roller', feel: 'Front of your thighs', cues: ['Lift', 'Slowly down'], like: ['dbsquat', 'splitsquat'], aka: ['leg extensions', 'knee extension'],
    how: ['Sit back, roller on the front of your ankles.', 'Straighten your legs and hold one second.', 'Lower slowly.'], care: 'Lift it, do not kick it.' },
  legcurl: { name: 'Standing leg curl', group: 'legs', each: 'leg', start: 1, gear: 'Leg roller behind your ankle', feel: 'Back of your thigh', cues: ['Heel up', 'Slowly down'], like: ['dbrdl', 'pullthrough'], aka: ['leg curl', 'hamstring curl'],
    how: ['Stand facing the seat and hold on. Roller behind your ankle.', 'Curl your heel up toward your backside.', 'Lower slowly.'], care: 'Keep your hips still.' },
  kickback: { name: 'Ankle strap kickback', group: 'legs', each: 'leg', start: 1, gear: 'Low pulley, ankle strap', feel: 'Backside', cues: ['Push back', 'Slowly in'], like: ['dbrdl', 'splitsquat'], aka: ['kickback', 'glute kickback', 'cable kickback'],
    how: ['Strap on your ankle, face the machine and hold on.', 'Push your leg straight back and squeeze your backside.', 'Come back slowly.'], care: 'Do not arch your lower back.' },
  abduction: { name: 'Hip abduction', note: 'Leg out', group: 'legs', each: 'leg', start: 1, gear: 'Low pulley, strap on the outside leg', feel: 'Side of your hip', cues: ['Leg out', 'Slowly in'], like: ['splitsquat', 'dbsquat'], aka: ['ankle strap hip abduction', 'cable hip abduction'],
    how: ['Stand side-on and hold the machine. Strap on the leg furthest from it.', 'Lift that leg out to the side.', 'Come back slowly.'], care: 'Stand tall, do not lean over.' },
  adduction: { name: 'Hip adduction', note: 'Leg in', group: 'legs', each: 'leg', start: 1, gear: 'Low pulley, strap on the inside leg', feel: 'Inside of your thigh', cues: ['Leg in', 'Slowly out'], like: ['dbsquat', 'splitsquat'], aka: ['ankle strap hip adduction', 'cable hip adduction'],
    how: ['Stand side-on, a step away, and hold on. Strap on the leg closest to the machine.', 'Pull that leg in, just past your other leg.', 'Let it out slowly.'], care: 'Stand tall, do not twist.' },
  calf: { name: 'Calf raise', group: 'legs', start: 6, gear: 'Low pulley, bar', feel: 'Calves', cues: ['Up', 'Slowly down'], like: ['calfone'], aka: ['calf raises', 'standing calf raise', 'cable calf raise'],
    how: ['Stand tall, bar in both hands.', 'Go up on your toes as high as you can. Hold one second.', 'Lower slowly.'], care: 'Your knees stay almost straight.' },
  // Abs
  crunch: { name: 'Kneeling cable crunch', group: 'abs', start: 4, gear: 'High pulley, rope or strap', feel: 'Abs', cues: ['Curl down', 'Slowly up'], like: ['seatcrunch', 'kneeraise'], aka: ['cable crunch', 'kneeling crunch', 'crunch', 'crunches'],
    how: ['Kneel facing the machine, hands by your head.', 'Curl your ribs down toward your hips.', 'Come up slowly.'], care: 'Hips stay still. Use your belly, not your arms.' },
  seatcrunch: { name: 'Seated crunch', group: 'abs', start: 4, gear: 'Pulley above the back pad, ab strap over your shoulders', feel: 'Abs', cues: ['Curl down', 'Slowly up'], like: ['crunch', 'kneeraise'], aka: ['ab strap crunch', 'seated cable crunch', 'seated ab crunch'],
    how: ['Sit with your back to the pad, strap over your shoulders, and hold it at your chest.', 'Curl your ribs down toward your hips.', 'Come up slowly.'], care: 'Curl your back. Do not just bend at your hips.' },
  kneeraise: { name: 'Knee raise', group: 'abs', body: true, gear: 'Arm pads', feel: 'Lower abs', cues: ['Knees up', 'Slowly down'], like: ['crunch', 'legraise', 'twistraise'], aka: ['knee raises', 'hanging knee raise', 'captains chair knee raise'],
    how: ['Forearms on the pads, back against the pad, legs hanging.', 'Bring your knees up past your hips.', 'Lower slowly.'], care: 'No swinging.' },
  legraise: { name: 'Straight-leg raise', group: 'abs', body: true, gear: 'Arm pads', feel: 'Lower abs', cues: ['Legs up', 'Slowly down'], like: ['kneeraise', 'twistraise', 'crunch'], aka: ['leg raise', 'leg raises', 'hanging leg raise'],
    how: ['Forearms on the pads, back against the pad, legs hanging.', 'Lift your almost straight legs to hip height.', 'Lower slowly.'], care: 'If your lower back pulls, bend your knees.' },
  twistraise: { name: 'Twisting knee raise', group: 'abs', body: true, gear: 'Arm pads', feel: 'Abs and the sides of your belly', cues: ['Knees up', 'Slowly down'], like: ['kneeraise', 'legraise', 'crunch'], aka: ['oblique knee raise', 'twisting knee raises'],
    how: ['Forearms on the pads, back against the pad, legs hanging.', 'Bring your knees up to one side.', 'Lower slowly, then do the other side.'], care: 'Slow and controlled. No swinging.' },
};

const CARDIO = {
  stepper: { name: 'Stepper', group: 'cardio', time: true, sets: 1, mins: 10, gear: 'Stepper', feel: 'Legs, heart and lungs', cues: ['Steady steps'], like: ['bag'], aka: ['step machine', 'stair stepper', 'steps', 'stairs'],
    how: ['Stand tall, whole foot on the step.', 'Push down one foot at a time, steady pace.'], care: 'You should still be able to talk.' },
  bag: { name: 'Punching bag', group: 'cardio', time: true, sets: 3, mins: 2, gear: 'Bag, wraps and gloves', feel: 'Shoulders, belly, heart and lungs', cues: ['Jab', 'Cross'], like: ['stepper'], aka: ['boxing', 'heavy bag', 'bag', 'boxing bag', 'bag work'],
    how: ['Wraps and gloves on, hands up by your chin.', 'Punch straight, then pull your hand right back to your chin.'], care: 'Keep your wrist straight and hit with your first two knuckles.' },
};

const READY = [
  { id: 'fullupper', name: 'Full Upper Body', about: 'Chest, back, shoulders and arms', items: [['chestpress', 3, 10], ['dbrow', 3, 10], ['pushup', 3, 10], ['pulldown', 3, 10], ['dblateral', 3, 12], ['dbrear', 3, 12], ['preacher', 3, 10], ['pushdown', 3, 10]] },
  { id: 'fulllower', name: 'Full Lower Body', about: 'All of your legs, and core', items: [['dbsquat', 3, 10], ['dbrdl', 3, 10], ['legext', 3, 12], ['legcurl', 3, 10], ['calfone', 3, 12], ['seatcrunch', 3, 12], ['kneeraise', 3, 10], ['twistraise', 3, 10]] },
  { id: 'legs', name: 'Leg Day', about: 'Only legs, all of them', items: [['dbsquat', 3, 10], ['dbrdl', 3, 10], ['splitsquat', 3, 10], ['legext', 3, 12], ['legcurl', 3, 10], ['calfone', 3, 12]] },
  { id: 'arms', name: 'Arm Day', about: 'Biceps, triceps, forearms', items: [['preacher', 3, 10], ['pushdown', 3, 10], ['dbcurl', 3, 10], ['overhead', 3, 10], ['reversecurl', 3, 12], ['dbwrist', 3, 12]] },
  { id: 'upper', name: 'Upper Body', about: 'Chest, back and shoulders', items: [['chestpress', 3, 10], ['dbrow', 3, 10], ['pushup', 3, 10], ['pulldown', 3, 10], ['dblateral', 3, 12], ['dbrear', 3, 12]] },
  { id: 'lower', name: 'Lower Body', about: 'Mostly core, with backside and thighs', items: [['dbrdl', 3, 12], ['splitsquat', 3, 10], ['seatcrunch', 3, 12], ['kneeraise', 3, 10], ['twistraise', 3, 10]] },
];
