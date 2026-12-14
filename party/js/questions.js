// A few sample clues and editable placeholders. Each round has five categories and five clues.
const categories = [
  ["Christmas Movies", "Name That Song", "Friend Group", "Random Trivia", "MoreSmiles Arcade"],
  ["Guess the Price", "Christmas Facts", "Internet Trivia", "Who Said It?", "Live Challenges"]
];
export const starterBank = categories.map((names,r)=>({
  categories:names.map((name,c)=>({name, clues:Array.from({length:5},(_,i)=>({
    value:(r*5+i+1)*200,
    prompt:`Replace this clue: ${name} ${i+1}`,
    answer:"Replace this answer"
  }))}))
}));
Object.assign(starterBank[0].categories[0].clues[0], {prompt:"This green character tries to steal Christmas from Whoville.",answer:"The Grinch"});
Object.assign(starterBank[0].categories[3].clues[0], {prompt:"What is the largest planet in our solar system?",answer:"Jupiter"});
Object.assign(starterBank[0].categories[4].clues[0], {prompt:"Tap Rush — test the live leaderboard!",answer:"Highest score wins",arcade:{url:"demo.html",seconds:30}});
