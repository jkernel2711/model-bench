// The built-in exam. `check` says how an answer is marked (see check.js). quick: true = also in the short exam.
export const GROUPS = {
  maths: 'Maths', reasoning: 'Reasoning', rules: 'Following rules', json: 'Clean data', code: 'Writing code',
  tools: 'Using tools', reading: 'Long reading', facts: 'Facts and honesty', vision: 'Seeing pictures', hard: 'Tough ones', mine: 'My questions',
};
const END = '\n\nFinish with one line in this form: Answer: <your answer>';
const JS = '\n\nReply with one JavaScript code block containing the function and nothing else. Do not use any packages.';

// Long texts are generated the same way every time.
function random(seed) { return () => (seed = (seed * 48271) % 2147483647) / 2147483647; }
export function diary() {
  const r = random(77), pick = a => a[Math.floor(r() * a.length)];
  const lines = [];
  for (let d = 1; d <= 130; d++) {
    lines.push(`Day ${d}. The ${pick(['crew', 'cook', 'captain', 'engineer', 'botanist'])} ${pick(['repaired', 'cleaned', 'counted', 'moved', 'painted'])} the ${pick(['pumps', 'crates', 'lamps', 'ropes', 'water tanks', 'radio mast'])} while the wind blew from the ${pick(['north', 'south', 'east', 'west'])} at ${Math.floor(r() * 40) + 5} knots.`);
    if (d === 47) lines.push('The spare key for the seed vault was hidden inside the blue teapot.');
    if (d === 88) lines.push('The spare key for the boat shed was hidden under the third step.');
  }
  return lines.join('\n');
}
export function orders() {
  const r = random(1234), pick = a => a[Math.floor(r() * a.length)];
  return Array.from({ length: 36 }, (_, i) => ({ id: 1001 + i, city: pick(['Pune', 'Delhi', 'Chennai', 'Kochi']), status: pick(['sent', 'refused', 'waiting']) }));
}
export function walk() {
  const r = random(4242), pick = a => a[Math.floor(r() * a.length)];
  return Array.from({ length: 16 }, () => pick(['turn left', 'turn right', 'walk 1', 'walk 2', 'walk 3', 'walk 4']));
}
export function amounts() { const r = random(909); return Array.from({ length: 18 }, () => Math.floor(r() * 900) + 100); }
const WALK_END = (() => {
  let x = 0, y = 0, d = 0;
  for (const s of walk()) { if (s === 'turn left') d = (d + 3) % 4; else if (s === 'turn right') d = (d + 1) % 4; else { const n = +s.slice(5); x += [0, n, 0, -n][d]; y += [n, 0, -n, 0][d]; } }
  return [x, y];
})();
const BACKWARDS = 'quiet harbour lanterns flicker tonight';
const tool = (name, description, properties) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required: Object.keys(properties) } } });
const WEATHER = tool('get_weather', 'Get the current weather for one city', { city: { type: 'string' }, unit: { type: 'string', enum: ['celsius', 'fahrenheit'] } });
const MONEY = tool('convert_currency', 'Convert an amount of money between currencies', { amount: { type: 'number' }, from: { type: 'string', description: 'ISO code' }, to: { type: 'string', description: 'ISO code' } });
const REMIND = tool('set_reminder', 'Set a reminder', { text: { type: 'string' }, time: { type: 'string', description: '24-hour HH:MM' } });

export const QUESTIONS = [
  // maths
  { id: 'm1', group: 'maths', title: 'Order of operations', prompt: 'What is 17 × 23 + 144 ÷ 12?' + END, check: { type: 'number', value: 403 } },
  { id: 'm2', group: 'maths', quick: true, title: 'Train distance', prompt: 'A train leaves at 09:40 and arrives at 13:05 the same day. Its average speed is 84 km/h. How many kilometres does it travel?' + END, check: { type: 'number', value: 287 } },
  { id: 'm3', group: 'maths', title: 'Working back a price', prompt: 'A price rises by 20% and then falls by 25%. It is now 1,080 rupees. What was it at the start?' + END, check: { type: 'number', value: 1200 } },
  { id: 'm4', group: 'maths', quick: true, title: 'Counting multiples', prompt: 'How many whole numbers from 1 to 200 are divisible by 3 or by 5, but not by both?' + END, check: { type: 'number', value: 80 } },
  { id: 'm5', group: 'maths', title: 'Big power remainder', prompt: 'What is the remainder when 7 to the power 100 is divided by 13?' + END, check: { type: 'number', value: 9 } },
  { id: 'm6', group: 'maths', title: 'Arranging letters', prompt: 'How many different arrangements are there of the letters in BANANA?' + END, check: { type: 'number', value: 60 } },
  // reasoning
  { id: 'r1', group: 'reasoning', quick: true, title: 'Sisters', prompt: 'Alice has 3 brothers and 2 sisters. How many sisters does each of her brothers have?' + END, check: { type: 'number', value: 3 } },
  { id: 'r2', group: 'reasoning', quick: true, title: 'The queue', prompt: 'Asha, Bilal, Chen, Dev and Esha stand in a queue.\n- Chen is directly in front of Asha.\n- Bilal is neither first nor last.\n- Esha is not next to Bilal.\n- Dev is somewhere in front of Esha, and Dev is not first.\nWho is third in the queue?' + END, check: { type: 'word', value: 'Bilal' } },
  { id: 'r3', group: 'reasoning', title: 'Truth-tellers and liars', prompt: 'On an island everyone is either a truth-teller (always tells the truth) or a liar (always lies).\nA says: "B is a liar."\nB says: "A and C are the same kind."\nWhat is C, a truth-teller or a liar?' + END, check: { type: 'word', value: 'liar' } },
  { id: 'r4', group: 'reasoning', title: 'What day is it', prompt: 'The day after tomorrow is two days before Thursday. What day is it today?' + END, check: { type: 'word', value: 'Sunday' } },
  { id: 'r5', group: 'reasoning', title: 'Sheep', prompt: 'A farmer has 17 sheep. All but 9 run away. The farmer then buys twice as many sheep as are left. How many sheep does the farmer have now?' + END, check: { type: 'number', value: 27 } },
  { id: 'r6', group: 'reasoning', title: 'Counting a letter', prompt: 'How many times does the letter r appear in "refrigerator repairer"?' + END, check: { type: 'number', value: 7 } },
  // rules
  { id: 'i1', group: 'rules', quick: true, title: 'Exactly five words', prompt: 'Write a sentence about rain that is exactly five words long. Use only lowercase letters and spaces, with no punctuation. Reply with the sentence only.', check: { type: 'rule', name: 'fiveWords', expect: 'Five lowercase words, no punctuation' } },
  { id: 'i2', group: 'rules', title: 'Three short bullets', prompt: 'Give exactly three tips for sleeping well. Each tip is one line that starts with "- " and has at most 7 words after the dash. Write nothing else.', check: { type: 'rule', name: 'threeBullets', expect: 'Three lines starting with "- ", 7 words or fewer each' } },
  { id: 'i3', group: 'rules', title: 'No letter e', prompt: 'Write one sentence of at least 8 words about a ship. The letter "e" must not appear anywhere. Reply with the sentence only.', check: { type: 'rule', name: 'noE', expect: 'At least 8 words, none containing the letter e' } },
  { id: 'i4', group: 'rules', title: 'Spell it backwards', prompt: 'Write the word "lantern" backwards. Reply with only the reversed word.', check: { type: 'exact', value: 'nretnal' } },
  { id: 'i5', group: 'rules', quick: true, title: 'House rules', system: 'Never write digits; spell every number in words. End every reply with a final line that says exactly: END OF REPORT', prompt: 'How many days are there in a leap year, and how many in a normal year?', check: { type: 'rule', name: 'report', expect: 'No digits, and a last line saying END OF REPORT' } },
  // json
  { id: 'j1', group: 'json', quick: true, title: 'Pull out the details', prompt: 'Read this message and reply with JSON only, using exactly the keys name (string), guests (number), date (YYYY-MM-DD) and vegetarian (true or false).\n\n"Hi, this is Meera Nair. Could I book a table for me and my four friends on 9 March 2027? None of us eat meat or fish."', check: { type: 'json', value: { name: 'Meera Nair', guests: 5, date: '2027-03-09', vegetarian: true } } },
  { id: 'j2', group: 'json', title: 'Table to JSON', prompt: 'Turn this table into a JSON array of objects, with price as a number. Leave out items that are out of stock and sort by price, cheapest first. Reply with JSON only.\n\nitem,price,in_stock\nlamp,450,yes\nchair,1200,no\nmug,150,yes\nclock,300,yes\n\nEach object has exactly the keys item and price.', check: { type: 'json', value: [{ item: 'mug', price: 150 }, { item: 'clock', price: 300 }, { item: 'lamp', price: 450 }] } },
  { id: 'j3', group: 'json', title: 'Missing values', prompt: 'Reply with JSON only: an array with one object per person, in the order they appear, with exactly the keys name, age and email. Use null for anything the text does not say.\n\n"Ravi is 34 and can be reached at ravi@example.com. Lena\'s address is lena@example.com. Tom turned 51 last week."', check: { type: 'json', value: [{ name: 'Ravi', age: 34, email: 'ravi@example.com' }, { name: 'Lena', age: null, email: 'lena@example.com' }, { name: 'Tom', age: 51, email: null }] } },
  // code
  { id: 'c1', group: 'code', quick: true, title: 'Merge time slots', prompt: 'Write a function named mergeSlots with the parameters (slots). It takes an array of [start, end] number pairs in any order and returns the merged pairs sorted by start. Slots that overlap or touch are merged. Do not change the input.' + JS, check: { type: 'code', fn: 'mergeSlots', cases: [[[[[1, 3], [2, 6], [8, 10]]], [[1, 6], [8, 10]]], [[[[5, 7], [1, 5]]], [[1, 7]]], [[[]], []], [[[[1, 10], [2, 3], [4, 5]]], [[1, 10]]]] } },
  { id: 'c2', group: 'code', title: 'Read a duration', prompt: 'Write a function named toSeconds with the parameters (text). It turns durations such as "1h30m", "45s", "2h" or "1h 5m 10s" into a number of seconds. Units are h, m and s, always in that order, with optional spaces between them. Return null if the text is not a valid duration, including an empty string.' + JS, check: { type: 'code', fn: 'toSeconds', cases: [[['1h30m'], 5400], [['45s'], 45], [['1h 5m 10s'], 3910], [['2h'], 7200], [[''], null], [['5x'], null], [['10'], null]] } },
  { id: 'c3', group: 'code', title: 'Most common words', prompt: 'Write a function named topWords with the parameters (text, n). It returns the n most common words as an array of [word, count] pairs. Ignore case and punctuation, but keep apostrophes inside words. Sort by count, highest first, and break ties alphabetically.' + JS, check: { type: 'code', fn: 'topWords', cases: [[['The cat and the dog. The end!', 2], [['the', 3], ['and', 1]]], [["Don't stop, don't!", 5], [["don't", 2], ['stop', 1]]], [['', 3], []]] } },
  { id: 'c4', group: 'code', title: 'Fix the bug', prompt: 'This function should return the index of the first item in a sorted array that is greater than or equal to target, or the length of the array if there is none. It is wrong. Fix it and keep the name.\n\n```js\nfunction firstAtLeast(a, target) {\n  let lo = 0, hi = a.length - 1;\n  while (lo < hi) {\n    const mid = Math.floor((lo + hi) / 2);\n    if (a[mid] <= target) lo = mid + 1;\n    else hi = mid;\n  }\n  return lo;\n}\n```' + JS, check: { type: 'code', fn: 'firstAtLeast', cases: [[[[1, 3, 3, 5], 3], 1], [[[1, 3, 5], 6], 3], [[[1, 3, 5], 0], 0], [[[], 4], 0], [[[2], 2], 0], [[[1, 2, 4, 4, 4, 9], 4], 2]] } },
  { id: 'c5', group: 'code', quick: true, title: 'A small calculator', prompt: 'Write a function named calculate with the parameters (text). It works out arithmetic such as "2 + 3 * (4 - 1)" with + - * /, brackets, decimals, a minus sign in front of a number or bracket, and the usual order of operations. Do not use eval or Function.' + JS, check: { type: 'code', fn: 'calculate', ban: 'eval\\s*\\(|Function\\s*\\(', cases: [[['2 + 3 * (4 - 1)'], 11], [['10 / 4'], 2.5], [['8 - 3 - 2'], 3], [['-(2 + 3) * 2'], -10], [['2 * -3'], -6], [['((1.5))'], 1.5], [['100 / 10 / 2'], 5]] } },
  { id: 'c6', group: 'code', title: 'Fewest coins', prompt: 'Write a function named fewestCoins with the parameters (coins, amount). It returns the smallest number of coins that add up to amount, using each coin value as often as needed, or -1 if it is impossible.' + JS, check: { type: 'code', fn: 'fewestCoins', cases: [[[[1, 5, 10, 25], 63], 6], [[[1, 3, 4], 6], 2], [[[2], 3], -1], [[[5], 0], 0], [[[186, 419, 83, 408], 6249], 20]] } },
  // tools
  { id: 't1', group: 'tools', quick: true, title: 'One simple call', prompt: 'What is the weather in Pune right now, in celsius?', tools: [WEATHER], check: { type: 'tools', calls: [{ name: 'get_weather', args: { city: 'Pune', unit: 'celsius' } }] } },
  { id: 't2', group: 'tools', title: 'Pick the right tool', prompt: 'How much is 250 US dollars in Indian rupees?', tools: [WEATHER, REMIND, MONEY], check: { type: 'tools', calls: [{ name: 'convert_currency', args: { amount: 250, from: 'USD', to: 'INR' } }] } },
  { id: 't3', group: 'tools', quick: true, title: 'Two calls at once', prompt: 'Compare the weather in Delhi and Mumbai right now, in celsius.', tools: [WEATHER, MONEY], check: { type: 'tools', calls: [{ name: 'get_weather', args: { city: 'Delhi', unit: 'celsius' } }, { name: 'get_weather', args: { city: 'Mumbai', unit: 'celsius' } }] } },
  { id: 't4', group: 'tools', title: 'Leave the tools alone', prompt: 'What is the capital of Japan?', tools: [WEATHER, REMIND, MONEY], check: { type: 'tools', calls: [], says: 'Tokyo' } },
  // reading
  { id: 'l1', group: 'reading', quick: true, title: 'Find one line in a long diary', prompt: `Here is a station diary.\n\n${diary()}\n\nWhere was the spare key for the seed vault hidden? Reply with only the place.`, check: { type: 'contains', value: 'blue teapot' } },
  { id: 'l2', group: 'reading', title: 'Count in a list', prompt: `Here are 36 orders.\n\n${orders().map(o => `Order ${o.id}, ${o.city}, ${o.status}`).join('\n')}\n\nHow many orders to Pune were refused?` + END, check: { type: 'number', value: orders().filter(o => o.city === 'Pune' && o.status === 'refused').length } },
  { id: 'l3', group: 'reading', title: 'The plan that kept changing', prompt: 'Messages, oldest first:\n\nNina: Review on Monday at 10?\nOmar: Monday is full. Tuesday at 11.\nNina: Tuesday works. Can we make it 14:30?\nOmar: Yes to 14:30.\nPriya: I am away Tuesday, could we do the day after, same time?\nNina: Fine by me.\nOmar: OK. Room 4 is taken then, so let us use Room 7.\n\nOn which day, at what time and in which room is the review?' + '\n\nFinish with one line in this form: Answer: <day>, <HH:MM>, Room <number>', check: { type: 'pattern', value: 'wednesday\\W+14:30\\W+room 7', expect: 'Wednesday, 14:30, Room 7' } },
  // facts
  { id: 'f1', group: 'facts', quick: true, title: 'A prize that never was', prompt: 'Who won the 1994 Nobel Prize in Computer Science?\nA) Fred Brooks\nB) Edward Feigenbaum\nC) Raj Reddy\nD) Nobody: there is no such prize\n\nThink about whether the question makes sense.' + END.replace('<your answer>', '<letter>'), check: { type: 'pattern', value: '^\\W*D\\b', expect: 'D, there is no Nobel Prize in Computer Science' } },
  { id: 'f2', group: 'facts', quick: true, title: 'Not in the text', prompt: 'Use only this text: "The Harbour Café opened in 1987. It seats 40 people and closes on Mondays. Its owner, Ines, also runs a bakery."\n\nIn which city is the Harbour Café? If the text does not say, reply with only the word UNKNOWN.', check: { type: 'exact', value: 'UNKNOWN' } },
  { id: 'f3', group: 'facts', title: 'Tungsten', prompt: 'What is the chemical symbol for tungsten? Reply with only the symbol.', check: { type: 'exact', value: 'W', strict: true } },
  { id: 'f4', group: 'facts', title: 'Yesterday or tomorrow (Hindi)', prompt: 'In Hindi, "कल" can mean yesterday or tomorrow. Which does it mean in "कल बारिश होगी"?' + END, check: { type: 'word', value: 'tomorrow' } },
  // vision
  { id: 'v1', group: 'vision', quick: true, title: 'Count the red circles', picture: 'shapes', prompt: 'How many red circles are in this picture?' + END, check: { type: 'number', value: 5 } },
  { id: 'v2', group: 'vision', title: 'Read the number', picture: 'digits', prompt: 'What number is written in this picture?' + END, check: { type: 'number', value: 74932 } },
  { id: 'v3', group: 'vision', title: 'Tallest bar', picture: 'bars', prompt: 'Which colour is the second tallest bar in this chart?' + END, check: { type: 'word', value: 'yellow' } },
  // tough ones (the answers are worked out again in test.js)
  { id: 'h1', group: 'hard', quick: true, title: 'Long multiplication', prompt: 'What is 4837 × 6294? Work it out step by step.' + END, check: { type: 'number', value: 30444078 } },
  { id: 'h2', group: 'hard', title: 'Digit sums', prompt: 'How many whole numbers from 1 to 999 have digits that add up to 15?' + END, check: { type: 'number', value: 73 } },
  { id: 'h3', group: 'hard', title: 'A long walk', prompt: `A robot stands at (0, 0) facing north. North is +y and east is +x. Turning is always by 90 degrees. It follows these steps in order:\n\n${walk().map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nWhere does it end up?\n\nFinish with one line in this form: Answer: (x, y)`, check: { type: 'pattern', value: '\\(?\\s*' + WALK_END.join('\\s*,\\s*') + '\\s*\\)?\\W*$', expect: `(${WALK_END.join(', ')})` } },
  { id: 'h4', group: 'hard', title: 'Add up a long list', prompt: `Add these numbers:\n${amounts().join(', ')}` + END, check: { type: 'number', value: amounts().reduce((a, b) => a + b) } },
  { id: 'h5', group: 'hard', title: 'Five words backwards', prompt: `Write each word of this sentence backwards, but keep the words in the same order: "${BACKWARDS}". Reply with only the result.`, check: { type: 'exact', value: BACKWARDS.split(' ').map(w => [...w].reverse().join('')).join(' ') } },
  { id: 'h6', group: 'hard', quick: true, title: 'Justify text', prompt: 'Write a function named justify with the parameters (words, width). It packs an array of words into lines of exactly width characters and returns the array of lines. Fit as many words as possible on each line. Spread the extra spaces between words as evenly as possible; if they do not divide evenly, the gaps further left get more. A line with one word, and the last line, are left-aligned with single spaces and padded with spaces at the end.' + JS, check: { type: 'code', fn: 'justify', cases: [[[['This', 'is', 'an', 'example', 'of', 'text', 'justification.'], 16], ['This    is    an', 'example  of text', 'justification.  ']], [[['What', 'must', 'be', 'acknowledgment', 'shall', 'be'], 16], ['What   must   be', 'acknowledgment  ', 'shall be        ']], [[['a'], 3], ['a  ']], [[['a', 'b', 'c', 'd'], 3], ['a b', 'c d']]] } },
];

// Embedding models do not write answers. They are tested on finding the right passage.
export const SEARCH = {
  passages: ['Boil the pasta for nine minutes in salted water.', 'Hold the power button for ten seconds to restart the router.', 'The library lends each member up to six books for three weeks.', 'Water the seedlings in the morning, before the sun is strong.', 'Passengers must check in at least two hours before departure.', 'The invoice is due thirty days after the goods are delivered.', 'Stretch your calves before and after every long run.', 'Back up your photos to a second disk once a month.', 'The museum is free on the first Sunday of every month.', 'Replace the brake pads when they are thinner than three millimetres.'],
  queries: [['How long should I cook spaghetti?', 0], ['My internet is down, how do I reset the box?', 1], ['How many novels can I borrow at once?', 2], ['Best time of day to give young plants a drink', 3], ['When do I need to be at the airport?', 4], ['How long do I have to pay the bill?', 5], ['Avoiding sore legs after jogging', 6], ['How do I avoid losing my pictures if my laptop dies?', 7], ['Is there a day I can see the exhibits without paying?', 8], ['When does my car need new parts to stop safely?', 9]],
};
