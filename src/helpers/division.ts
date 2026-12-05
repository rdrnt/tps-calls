// TPS names its divisions "53 Division", but the feed sends "D53". Other units
// (e.g. "HP") are shown as sent, since their meaning isn't published.
export const formatDivision = (division: string | undefined) => {
  const code = division?.trim();
  if (!code) return undefined;
  const number = /^D(\d+)$/i.exec(code)?.[1];
  return number ? `${number} Division` : code;
};
