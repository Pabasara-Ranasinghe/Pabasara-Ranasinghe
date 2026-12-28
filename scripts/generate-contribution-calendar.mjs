import { writeFile } from "node:fs/promises";

const username = "Pabasara-Ranasinghe";
const COLORS = {
  NONE: "#F6D8BD",
  FIRST_QUARTILE: "#F39399",
  SECOND_QUARTILE: "#CF4173",
  THIRD_QUARTILE: "#A83A5D",
  FOURTH_QUARTILE: "#5D3140",
};

const query = `query($login: String!) { user(login: $login) { contributionsCollection {
  contributionCalendar { totalContributions
    weeks { contributionDays { date weekday contributionLevel } } } } } }`;

async function fetchCalendar() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query, variables: { login: username } }),
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body));
  return body.data.user.contributionsCollection.contributionCalendar;
}

const rect = (x, y, fill) =>
  `  <rect x="${x}" y="${y}" width="16" height="16" rx="4" fill="${fill}"/>`;
const text = (x, y, value, extra = "") =>
  `  <text x="${x}" y="${y}"${extra}>${value}</text>`;

function createSvg({ weeks, totalContributions }) {
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="1326" height="286" viewBox="0 0 1326 286" role="img" aria-label="GitHub contribution calendar for ${username}" font-family="Segoe UI, Arial, sans-serif" font-size="18" fill="#000">`,
    `  <rect x="2" y="2" width="1322" height="282" rx="22" fill="#FFFAF7" stroke="#F6D8BD"/>`,
  ];

  const months = weeks.map((w) =>
    new Date(`${w.contributionDays[0].date}T00:00:00Z`)
      .toLocaleString("en-US", { month: "short", timeZone: "UTC" }));
  const changes = months.flatMap((m, i) => (i === 0 || m !== months[i - 1] ? [i] : []));
  changes.forEach((i, n) => {
    const tooClose = n + 1 < changes.length && changes[n + 1] - i < 3;
    if (!tooClose && i <= weeks.length - 2) out.push(text(86 + i * 21.25, 57, months[i]));
  });

  for (const [label, y] of [["Mon", 106], ["Wed", 149], ["Fri", 191]])
    out.push(text(76, y, label, ' text-anchor="end"'));

  weeks.forEach((week, i) => {
    for (const day of week.contributionDays)
      out.push(rect(86 + i * 21.25, Math.round(69 + day.weekday * 21.33), COLORS[day.contributionLevel]));
  });

  out.push(text(86, 242, `${totalContributions.toLocaleString("en-US")} contributions in the last year`));
  out.push(text(1016, 242, "Less"));
  Object.values(COLORS).forEach((fill, i) => out.push(rect(1059 + i * 20, 227, fill)));
  out.push(text(1166, 242, "More"), "</svg>");
  return out.join("\n") + "\n";
}

const calendar = await fetchCalendar();
await writeFile("public/contribution-calendar.svg", createSvg(calendar));
console.log(`Updated: ${calendar.totalContributions} contributions`);
