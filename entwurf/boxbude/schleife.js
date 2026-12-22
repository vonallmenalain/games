    // Die Drehorgel.
    "a-box-orgel": () => schleifeBauen(({ aus, takt }) => { takt(() => {}, 200); void aus; return { setze: () => {} }; }),
