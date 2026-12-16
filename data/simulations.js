export const categories = [
  { slug: 'mechanics',        title: 'Mechanics',        blurb: 'Kinematics, forces, energy, rotation, oscillations.', tag: '1 LIVE' },
  { slug: 'thermodynamics',   title: 'Thermodynamics',   blurb: 'Heat, gases, kinetic theory, entropy.',               tag: 'SOON' },
  { slug: 'electromagnetism', title: 'Electromagnetism', blurb: 'Circuits, fields, magnetism, induction.',             tag: '3 LIVE' },
  { slug: 'waves-optics',     title: 'Waves & optics',   blurb: 'Interference, diffraction, lenses, sound.',           tag: '3 LIVE' },
  { slug: 'modern-physics',   title: 'Modern physics',   blurb: 'Quanta, atoms, nuclei, relativity.',                  tag: 'SOON' },
  { slug: 'mixed-bag',        title: 'Mixed bag',        blurb: 'Cross-topic experiments and one-offs.',               tag: 'SOON' },
];

// Individual simulations, keyed by category slug. Add to these as you build them.
export const simulations = {
  mechanics: [
    {
      slug: 'pendulum',
      title: 'Pendulum',
      blurb: 'Measure g from small oscillations, then chase the amplitude series.',
      status: 'live',
      href: '/simulations/pendulum',
    },
  ],
  electromagnetism: [
    {
      slug: 'circuits',
      title: 'RC Circuits',
      blurb: 'Measure a capacitance from its decay, then chase one too fast to follow.',
      status: 'live',
      href: '/simulations/circuits',
    },
    {
      slug: 'circuits-nonlinear',
      title: 'Non-Linear Circuit Elements',
      blurb: 'Find B from a heated thermistor, then chase a capacitance that depends on voltage.',
      status: 'live',
      href: '/simulations/circuits-nonlinear',
    },
    {
      slug: 'circuit-builder',
      title: 'Circuit Builder',
      blurb: 'Free-build sandbox — every component, unlimited stock, no guide.',
      status: 'live',
      href: '/simulations/circuit-builder',
    },
  ],
  'waves-optics': [
    {
      slug: 'microwave',
      title: 'Microwave Optics',
      blurb: 'Find a slab’s index from two interference minima, then a prism’s from a beam tunnelling across a gap.',
      status: 'live',
      href: '/simulations/microwave',
    },
    {
      slug: 'disk',
      title: 'Refraction in a glass disk',
      blurb: 'Trace a beam through a disk: read where it enters, where it leaves, and what the glass does in between.',
      status: 'live',
      href: '/simulations/disk',
    },
    {
      slug: 'prism',
      title: 'Dispersion in a prism',
      blurb: 'Turn a prism through minimum deviation and read four mercury lines off a distant screen.',
      status: 'live',
      href: '/simulations/prism',
    },
  ],
};
