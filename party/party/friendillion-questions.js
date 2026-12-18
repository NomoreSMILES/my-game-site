// Edit this file with your own friend-group prompts and accepted answers.
// Values are hand-assigned depth rewards, not measured popularity statistics.
// Each answer group is [feet, "answer", "alternate spelling", ...].
export const FRIENDILLION_QUESTIONS = [
  { prompt: "Name a pasta shape.", answers: [
    [12,"spaghetti","macaroni","penne"], [25,"fettuccine","linguine","rigatoni","ravioli","lasagna","lasagne","farfalle","bowtie","bow tie","tortellini","rotini"], [45,"orzo","bucatini","orecchiette","cavatappi","pappardelle","gemelli","conchiglie","ditalini","fusilli","angel hair","capellini","manicotti","ziti"] ] },
  { prompt: "Name a musical instrument.", answers: [
    [12,"piano","guitar","violin","drums","drum","flute"], [25,"viola","cello","clarinet","trumpet","trombone","saxophone","sax","bass","ukulele","harp","oboe","tuba","french horn","bassoon","double bass","organ","recorder"], [45,"ocarina","marimba","celesta","piccolo","accordion","mandolin","banjo","dulcimer","euphonium","sitar","theremin","bass clarinet","contrabassoon","glockenspiel","xylophone","vibraphone","harmonica","triangle","bagpipes"] ] },
  { prompt: "Name something you might find in a closet.", answers: [
    [12,"shirt","shirts","clothes","pants","shoes","shoe","jacket","coat","hanger","hangers"], [25,"backpack","hat","hats","sweater","dress","socks","basket","laundry basket","box","boxes","blanket","suitcase","belt","scarf","tie","shelf","shelves"], [45,"flashlight","torch","pasta","glass bottle","bottle","umbrella","board game","board games","vacuum","vacuum cleaner","sleeping bag","binoculars","shoebox","photo album","wrapping paper","treasure map","dust bunny"] ] },
  { prompt: "Name a type of fruit.", answers: [
    [12,"apple","banana","orange","grape","grapes","strawberry","strawberries"], [25,"mango","pineapple","watermelon","pear","peach","kiwi","plum","cherry","cherries","blueberry","blueberries","raspberry","raspberries","blackberry","lemon","lime","pomegranate","papaya","nectarine","grapefruit"], [45,"passion fruit","passionfruit","dragon fruit","dragonfruit","guava","lychee","rambutan","starfruit","star fruit","quince","kumquat","persimmon","jackfruit","fig","date","dates","tamarind","durian","cantaloupe","honeydew","apricot","coconut"] ] },
  { prompt: "Name a U.S. state.", answers: [
    [12,"utah","california","texas","florida","new york","hawaii"], [25,"alaska","arizona","colorado","nevada","idaho","washington","oregon","montana","wyoming","illinois","ohio","michigan","georgia","virginia","pennsylvania","massachusetts","tennessee","new mexico","north carolina","south carolina","new jersey","louisiana","indiana","wisconsin","minnesota","missouri","oklahoma","kansas"], [45,"alabama","arkansas","connecticut","delaware","iowa","kentucky","maine","maryland","mississippi","nebraska","new hampshire","north dakota","rhode island","south dakota","vermont","west virginia"] ] },
  { prompt: "Name an animal that lives in the ocean.", answers: [
    [12,"fish","shark","dolphin","whale","octopus","crab"], [25,"sea turtle","jellyfish","lobster","seal","seahorse","starfish","sea star","squid","stingray","manta ray","clownfish","tuna","orca","killer whale","oyster","clam","shrimp","pufferfish","sea otter"], [45,"nautilus","anglerfish","oarfish","sea cucumber","sea urchin","moray eel","cuttlefish","narwhal","manatee","dugong","giant isopod","horseshoe crab","mantis shrimp","lionfish","swordfish","sunfish","sand dollar","barnacle","sea slug","nudibranch"] ] },
  { prompt: "Name a pizza topping.", answers: [
    [12,"pepperoni","cheese","sausage","mushroom","mushrooms"], [25,"pineapple","ham","bacon","onion","onions","olives","black olives","bell pepper","peppers","chicken","tomato","tomatoes","spinach","jalapeno","jalapenos","ground beef","beef","basil","garlic"], [45,"artichoke","artichokes","anchovy","anchovies","arugula","prosciutto","feta","ricotta","goat cheese","figs","truffle","pesto","roasted garlic","sun dried tomatoes","sundried tomatoes","banana peppers","caramelized onions","eggplant","broccoli","potatoes","corn"] ] },
  { prompt: "Name something you could bring on a camping trip.", answers: [
    [12,"tent","sleeping bag","flashlight","water","food","backpack"], [25,"lantern","pillow","blanket","camping chair","chair","cooler","first aid kit","map","compass","water bottle","sunscreen","bug spray","raincoat","boots","hiking boots","hammock","tarp","rope","snacks","matches","stove"], [45,"binoculars","star chart","field guide","bird guide","solar charger","portable charger","dry bag","camping pillow","headlamp","sleeping pad","mosquito net","trekking poles","water filter","deck of cards","journal","camera","guitar","viola"] ] }
];

export function normalizeAnswer(value) {
  return String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/^(?:a|an|the) /, "");
}

export function answerDepth(question, answer) {
  const normalized = normalizeAnswer(answer);
  if (!normalized) return 0;
  return question.answers.find(group => group.slice(1).some(word => normalizeAnswer(word) === normalized))?.[0] || 0;
}

// -1 = before start, count = after end. Everyone uses the same host timestamps.
export function getFriendillionRound(start, end, current, count) {
  if (!start || !end || end <= start || current < start) return -1;
  if (current >= end) return count;
  return Math.min(count - 1, Math.floor((current - start) * count / (end - start)));
}
