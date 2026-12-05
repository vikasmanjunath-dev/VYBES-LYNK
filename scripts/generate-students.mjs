// Generates src/demo/students.json: ~30 deterministic fake students spread across the default campus.
import fs from 'node:fs';
let seed = 20260101;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const first = ['Aarav','Ananya','Vihaan','Diya','Arjun','Ishita','Kabir','Meera','Rohan','Saanvi','Aditya','Kavya','Nikhil','Priya','Rahul','Sneha','Karthik','Tanvi','Varun','Pooja','Siddharth','Riya','Harsh','Nisha','Manav','Aisha','Dev','Lakshmi','Yash','Zoya'];
const last = ['Sharma','Rao','Patel','Nair','Iyer','Reddy','Gupta','Menon','Joshi','Kulkarni','Bhat','Shetty','Verma','Das','Naidu'];
const branches = [['CSE','CS'],['ISE','IS'],['AIML','AI'],['ECE','EC'],['EEE','EE'],['Mechanical','ME'],['Civil','CV'],['Biotech','BT']];
const interests = ['cricket','football','chess','photography','anime','hackathons','guitar','dance','startups','badminton','movies','trekking','ai','design','poetry','coffee','basketball','gaming','reading','cooking'];
const vibes = ['Chill','Gym','Coder','Artsy','Foodie','Gamer','Night Owl','Sports','Music','Bookworm'];
const bios = ['Here for good vibes and better chai.','Building things at 2am.','Will trade notes for coffee.','Ask me about my playlist.','Always up for a game of anything.','Weekend trekker, weekday overthinker.','Finding my people.','Open to collabs and random chats.','Lifting, learning, repeat.','Sketchbook in one hand, snack in the other.'];
// default campus box (DSATM, centre 12.825089, 77.515091, r=300 m)
const B = { south: 12.8224, west: 77.5123, north: 12.8278, east: 77.5179 };
const out = [];
for (let i = 0; i < 30; i++) {
  const [branch, code] = pick(branches);
  const year = 1 + Math.floor(rnd() * 4);
  const yy = String(26 - year - 0).padStart(2, '0'); // admission year digits
  const usn = `1DT${yy}${code}${String(i + 1).padStart(3, '0')}`;
  const name = `${first[i]} ${pick(last)}`;
  const n = 2 + Math.floor(rnd() * 3);
  const my = new Set(); while (my.size < n) my.add(pick(interests));
  const mv = new Set(); const vn = 1 + Math.floor(rnd() * 3); while (mv.size < vn) mv.add(pick(vibes));
  out.push({
    n: i + 1,
    full_name: name,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}${i + 1}@college.edu`,
    usn, branch, course: pick(['B.E.','B.E.','B.E.','B.Tech','MBA']),
    year, age: 17 + year + Math.floor(rnd() * 2),
    bio: pick(bios), interests: [...my], vibes: [...mv],
    lat: Math.round((B.south + 0.0005 + rnd() * (B.north - B.south - 0.001)) * 1e4) / 1e4,
    lng: Math.round((B.west + 0.0005 + rnd() * (B.east - B.west - 0.001)) * 1e4) / 1e4,
    live: i < 24,   // 24 of 30 are "active now", the rest are offline
  });
}
fs.writeFileSync('src/demo/students.json', JSON.stringify(out, null, 2) + '\n');
console.log(out.length, 'students;', out.filter(s=>s.live).length, 'live');
