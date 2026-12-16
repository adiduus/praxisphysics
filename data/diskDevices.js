// The disk bench's device notes (InstrumentNote content), split from
// data/diskGuide.js so the bench can import them without the guide's
// server-rendered maths. Device only, never method — see docs/conventions.md.
// Nothing here mentions the rim's zero, that the two parts should agree, the
// minimum, the plot or what the spots encode: those are the experiment's
// discoveries (data/diskGuide.js).
export const diskDevices = {
  disk: {
    name: 'glass disk',
    note: 'A disk of dense flint, 6 cm in radius, fixed in a graduated ring at the centre of the bench. A laser on a vertical translation stage and a remote screen complete the bench.',
  },
  screen: {
    name: 'remote screen',
    note: 'A screen that catches the beam leaving the disk, ruled in millimetres, and reads the direction it leaves in, to half a degree. Its scale continues past a full turn rather than wrapping at 360°.',
  },
};
