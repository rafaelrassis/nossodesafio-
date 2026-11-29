import { PrismaClient } from "@prisma/client";
import { generateInviteCode } from "../src/lib/invite.ts";
import { today } from "../src/lib/day.ts";

const prisma = new PrismaClient();

const couple = await prisma.couple.create({
  data: {
    inviteCode: generateInviteCode(),
    members: {
      create: [
        { email: "rafael@example.com", name: "Rafael" },
        { email: "par@example.com", name: "Par" },
      ],
    },
    challenges: { create: [{ title: "Academia 4x por semana", category: "FITNESS", startDay: today() }] },
  },
  include: { members: true, challenges: true },
});

console.log("convite:", couple.inviteCode);
console.log("userIds:", couple.members.map((m) => `${m.name}=${m.id}`).join(" "));
await prisma.$disconnect();
