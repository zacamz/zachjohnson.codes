const RULES = [
  "Everyone secretly places four ships and two mines on one shared grid, columns A–O and rows 1–15. A ship is a straight line, across or down. Nothing shares a square.",
  "Carrier is 4 squares, Battleship is 3, Destroyer is 2, and Sub is 1.",
  "Turns go around the table. Each salvo gets the next number, starting at 1. Everyone writes that number in each square that was called.",
  "You may call up to as many squares as you have ship spaces still afloat. That starts at 10.",
  "Call them one at a time. If a square is someone's mine, they say bang and your turn ends. Squares already called still count.",
  "When the turn is over, anyone who was hit names the ship, not the square. A ship sinks when all of its squares have been hit, and its owner has that many fewer shots from then on.",
  "The log is the memory: under each ship, write the turn numbers that hit it, and use that to figure out where the fleet is sitting.",
];

export default RULES;
