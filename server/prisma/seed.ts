import { PrismaClient } from '@prisma/client';

/** Creates a fixed demo outing (id "demo") with a few guests so the heatmap has data. */
const prisma = new PrismaClient();

function nextWeekday(weekday: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7 || 7));
  d.setHours(hour, minute, 0, 0);
  return d;
}

const hours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000);

async function main() {
  await prisma.outing.deleteMany({ where: { id: 'demo' } });

  const fri = nextWeekday(5, 19);
  const sat = nextWeekday(6, 18);
  const satLunch = nextWeekday(6, 12);
  const sun = nextWeekday(0, 13);

  const outing = await prisma.outing.create({
    data: {
      id: 'demo',
      title: 'Ramen + board games',
      description: 'Dinner then games. Vote for when you can make it and where to eat.',
      hostToken: 'demo-host',
      slots: {
        create: [
          { startsAt: fri, endsAt: hours(fri, 3) },
          { startsAt: satLunch, endsAt: hours(satLunch, 2) },
          { startsAt: sat, endsAt: hours(sat, 3) },
          { startsAt: sun, endsAt: hours(sun, 3) },
        ],
      },
      venues: {
        create: [
          { name: 'Ramen Nagi', address: 'Palo Alto, CA', rating: 4.5, priceLevel: 2 },
          { name: 'Orenchi Ramen', address: 'Santa Clara, CA', rating: 4.4, priceLevel: 2 },
          { name: 'Game Kastle', address: 'Santa Clara, CA', rating: 4.6, priceLevel: 1 },
        ],
      },
    },
    include: { slots: { orderBy: { startsAt: 'asc' } }, venues: { orderBy: { createdAt: 'asc' } } },
  });

  const [s1, s2, s3, s4] = outing.slots.map((s) => s.id);
  const [v1, v2, v3] = outing.venues.map((v) => v.id);
  const guests = [
    { name: 'Alex', slots: [s1, s3], venues: [v1] },
    { name: 'Sam', slots: [s3, s4], venues: [v1, v3] },
    { name: 'Priya', slots: [s2, s3], venues: [v2] },
  ];
  for (const g of guests) {
    await prisma.participant.create({
      data: {
        outingId: outing.id,
        name: g.name,
        availability: { create: g.slots.map((slotId) => ({ slotId })) },
        votes: { create: g.venues.map((venueId) => ({ venueId })) },
      },
    });
  }

  console.log('Seeded demo outing:');
  console.log('  Guest link: http://localhost:5173/o/demo');
  console.log('  Host link:  http://localhost:5173/o/demo?host=demo-host');
}

main().finally(() => prisma.$disconnect());
