import Grid from "./Grid";
import RULES from "./rules";

const BLANK_LOGS = Array.from({ length: 10 }, (_, index) => index);

function Sheet() {
  return (
    <article className="bb-sheet">
      <div className="bb-noprint bb-actions">
        <button type="button" className="bb-go" onClick={() => window.print()}>Print the sheet</button>
        <p>Landscape letter paper fits the board, the rules, and ten logs.</p>
      </div>
      <h2>Beckner Battleship</h2>
      <ol className="bb-rules-list">
        {RULES.map((rule) => <li key={rule}>{rule}</li>)}
      </ol>
      <div className="bb-sheet-main">
        <div className="bb-boardwrap">
          <Grid label="Blank game board" />
        </div>
        <div className="bb-logsheet">
          {BLANK_LOGS.map((index) => (
            <section key={index} className="bb-log">
              <p className="bb-logname">&nbsp;</p>
              <p>C</p>
              <p>B</p>
              <p>D</p>
              <p>S</p>
            </section>
          ))}
        </div>
      </div>
      <div className="bb-sheet-foot">
        <div className="bb-own">
          <p>My ships</p>
          <Grid label="Grid for your own ships and mines" />
        </div>
        <p className="bb-key">
          C = Carrier, 4 &nbsp; B = Battleship, 3 &nbsp; D = Destroyer, 2 &nbsp; S = Sub, 1 &nbsp; X = mine, two of them.
          Rows 1 and 15 are marked to make the grid easier to count.
        </p>
      </div>
    </article>
  );
}

export default Sheet;
