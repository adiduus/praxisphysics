// The dispersion bench's device notes (InstrumentNote content), split from
// data/prismGuide.js so the bench can import them without the guide's
// server-rendered maths. Device only, never method — see docs/conventions.md.
// Nothing here mentions the screen's printed zero or how h is found: that is
// the experiment's discovery (data/prismGuide.js).
export const prismDevices = {
  prism: {
    name: 'prism and table',
    note: 'A 60.00° equilateral prism of dense flint, centred on an ungraduated table that turns about the vertical axis through its centre. The table has no angular scale; it is turned by hand.',
  },
  screen: {
    name: 'screen',
    note: 'A screen at the far side of the bench, ruled in millimetres from 0 to 140 cm. The image of the collimator slit falls on it as a vertical line.',
  },
  tape: {
    name: 'measuring tape',
    note: 'A tape reading the distance from the prism table to the screen, to a millimetre.',
  },
};
