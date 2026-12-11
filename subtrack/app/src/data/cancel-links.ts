// Each service's own cancel page (checked by hand), keyed by brand slug from brands.ts.
export const cancelLinks: Record<string, string> = {
  netflix: 'https://www.netflix.com/cancelplan',
  appletv: 'https://support.apple.com/en-us/118398',
  primevideo: 'https://www.primevideo.com/settings',
  disneyplus: 'https://help.disneyplus.com/article/disneyplus-en-ca-cancel',
  youtube: 'https://www.youtube.com/paid_memberships',
  crunchyroll: 'https://help.crunchyroll.com/hc/en-us/articles/17931128982164-How-do-I-cancel-my-membership-',
  spotify: 'https://www.spotify.com/account/subscription/',
  applemusic: 'https://support.apple.com/en-us/118399',
  deezer: 'https://www.deezer.com/account/subscription',
  chatgpt: 'https://help.openai.com/en/articles/7232927-canceling-your-chatgpt-subscription',
  claude: 'https://support.claude.com/en/articles/8325617-cancel-your-pro-max-or-ultra-subscription',
  perplexity: 'https://www.perplexity.ai/help-center/en/articles/10354283-canceling-a-subscription',
  microsoft365: 'https://account.microsoft.com/services',
  notion: 'https://www.notion.com/help/upgrade-or-downgrade-your-plan',
  canva: 'https://www.canva.com/help/cancel-canva-plan/',
  figma: 'https://help.figma.com/hc/en-us/articles/360046216313',
  adobe: 'https://account.adobe.com/plans',
  capcut: 'https://www.capcut.com/help/cancel-subscription',
  grammarly: 'https://support.grammarly.com/hc/en-us/articles/115000090172',
  icloud: 'https://support.apple.com/en-us/108047',
  googleone: 'https://one.google.com/settings',
  dropbox: 'https://www.dropbox.com/account/plan',
  linkedin: 'https://www.linkedin.com/premium/manage/',
  strava: 'https://www.strava.com/account',
  headspace: 'https://www.headspace.com/subscription/manage',
  calm: 'https://support.calm.com/hc/en-us/articles/115002473607-How-to-cancel-my-subscription',
  xbox: 'https://account.microsoft.com/services',
  playstation: 'https://www.playstation.com/en-us/support/subscriptions/cancel-playstation-plus/',
  glovo: 'https://glovoapp.com/en/gh/accra/glovo-prime',
  x: 'https://help.x.com/en/forms/x-premium',
  tinder: 'https://www.help.tinder.com/hc/en-us/articles/115003554466',
  bumble: 'https://support.bumble.com/hc/en-us/articles/28534541366045-Canceling-subscriptions',
  mtn: 'sms:138?body=STOP', // MTN Ghana help: STOP to 138 ends data bundle auto-renewal
  youtubemusic: 'https://www.youtube.com/paid_memberships',
  audible: 'https://www.audible.com/help/article/cancel-membership',
  gemini: 'https://one.google.com/settings',
  github: 'https://docs.github.com/en/copilot/how-tos/manage-your-account/view-and-change-your-copilot-plan',
  nordvpn: 'https://support.nordvpn.com/hc/en-us/articles/19556844985489',
  expressvpn: 'https://portal.expressvpn.com/my-subscription',
  starlink: 'https://www.starlink.com/support/article/aad0c84a-cdb1-8b3c-78c8-fa794b29b36f',
  chesscom: 'https://support.chess.com/en/articles/9831222-how-can-i-cancel-my-membership',
};

export const cancelLink = (slug: string): string | undefined => cancelLinks[slug];

/** What a cancel link reads as in a row: the site's domain, or the text to send. */
export const cancelLinkLabel = (url: string) => (url.startsWith('sms:138') ? 'Text STOP to 138' : url.replace(/^https:\/\/(www\.)?/, '').split('/')[0]);
