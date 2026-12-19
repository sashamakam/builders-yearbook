// Synthetic entries exercise all chapter, palette and layout combinations.
const PROJECTS = Array.from({ length: 41 }, (_, i) => {
  const chapter = i % 8;
  const title = ['Atlas', 'Beacon', 'Compass', 'Drift', 'Echo', 'Field', 'Grove', 'Harbour'][chapter];
  return {
    id: 'demo-' + i, name: title + ' ' + String(i + 1).padStart(2, '0'),
    builder: 'Studio ' + i, chapter, layout: i % 3, palette: i % 6,
    tagline: 'Sample page for chapter ' + (chapter + 1),
    description: 'This fictional project shows how the yearbook presents a student submission. Explore the archive to see other layouts.',
    tags: 'demo, workshop', tech: 'JavaScript', status: 'Prototype',
    url: 'https://example.org/project/' + i, date: '1 Dec 2026',
    artwork: '/assets/chapters/' + chapter + '.svg', images: [], x: 50, y: 50
  };
});
