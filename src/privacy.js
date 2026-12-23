export const privacyScript = '<script src="/assets/privacy.js"></script>';
export const settingsButton = '<button type="button" data-cookie-settings hidden>Cookie settings</button>';
export const cookieBanner = `<section id="cookie-settings" aria-labelledby="cookie-heading" hidden style="position:fixed;inset:auto 1rem 1rem auto;z-index:9999;box-sizing:border-box;width:min(28rem,calc(100% - 2rem));max-height:85vh;overflow:auto;padding:1rem;border:1px solid var(--line);border-radius:8px;background:#21222b;color:#e1e6eb;box-shadow:0 4px 24px #0006">
  <h2 id="cookie-heading">Cookie settings</h2>
  <p>Essential cookies keep Discord sign-in working. Choose which extras to enable on this device. <a href="/privacy">Privacy Policy</a></p>
  <label style="display:block;margin:.65rem 0"><input type="checkbox" style="width:auto;min-height:auto"> Remember my character, team, and planner drafts</label>
  <label style="display:block;margin:.65rem 0"><input type="checkbox" style="width:auto;min-height:auto"> Load Wowhead’s external tooltip script</label>
  <div style="display:flex;flex-wrap:wrap;gap:.5rem"><button type="button" data-necessary>Necessary only</button><button type="button" data-save>Save choices</button></div>
</section>`;

export const privacyArticle = `<main class="article-page"><article>
<h1>Privacy Policy</h1><p>Effective <time datetime="2026-12-07">December 7, 2026</time></p>
<div class="article-body">
<p>Solstice Guild operates solsticeguild.net. This policy explains how we use information when you browse the site, sign in with Discord, or take part in guild activities.</p>
<h2>Discord sign-in and guild chat</h2>
<p>When you sign in, we ask Discord for your identity, server list, and membership details to verify access to Solstice. We use your Discord ID, username, display name, avatar, and guild join date. We look up Solstice in your server list and can display its member and online counts. Discord handles your password. The site uses the authorization token during sign-in and stores a separate site session.</p>
<p>When guild chat is connected, the site checks your roles and channel permissions before showing feed messages from the configured Discord channel. It briefly caches Discord responses to serve that view. Discord describes its own practices in its <a href="https://discord.com/privacy">Privacy Policy</a>.</p>
<h2>Character and event information</h2>
<p>We store character links, submissions, RSVPs, group assignments, and records such as gear plans, loot reservations, and readiness reviews to run guild activities. Some character and equipment information comes from game and armory services. Guild members and organizers can see information used for their activities. Anyone with a public event link can see character names, attendance status, and published groups, including manually entered sign-ups. Keep private contact details out of those fields.</p>
<p>Anyone with a shared soft reserve link can see character names and their picks on new sheets. Organizers can import loot awards, including recipients. Deleting a sheet disables its links. The guild retains the records for raid history. Essential cookies remember organizer and player editing access for each sheet for 30 days. The private organizer link grants full control, including deletion. Keep your private edit link safe. Anyone who has it can change your picks while the sheet is open.</p>
<h2>Cookies and browser storage</h2>
<p>Starting Discord sign-in sets a security cookie for up to 10 minutes. The session cookie lasts 24 hours and can renew while you use the site. Signing out ends that session and asks your browser to clear site cookies, including saved organizer and player editing access. Your private links remain valid and can restore access. We remember your cookie choices for 180 days unless you sign out or clear cookies.</p>
<p>If you enable browser preferences, the site can remember your character and team, keep a working raid selection for the tab, and save planner drafts between visits. If you turn preferences off, the site stops reading and writing those preferences. Clear this site’s data in your browser to erase previously saved drafts and choices. Your server-side raid records are separate.</p>
<p>You can separately enable Wowhead’s external tooltip script. Your browser then connects to Wowhead, whose code can access browser data subject to your browser settings. You can change either choice here or from the footer. ${settingsButton}</p>
<h2>Service providers and external content</h2>
<p>Our hosting and network providers process requests to deliver and protect the site. When a page requests fonts from Google or images and item data from providers such as Discord, Blizzard, and Wowhead, those providers receive the IP address and request details needed to return the content. These requests can occur separately from the optional tooltip script. Game integrations use character, item, or report identifiers to retrieve relevant records.</p>
<h2>Retention and your choices</h2>
<p>Expired sessions cannot be used and are cleared during subsequent sign-ins. Guild records are kept while needed for membership, raid planning, and guild history. Disconnecting Solstice in Discord’s Authorized Apps stops future authorized access. To request deletion of information already held by Solstice, contact us directly.</p>
<p>Contact a Solstice guild officer in the guild Discord or in game to request access, correction, or deletion. Include your character name or Discord username so we can locate the record. We may ask you to verify ownership. Where applicable, you can also request restriction or portability, object to processing, or complain to your local data protection authority.</p>
<p>Where European data protection law applies, we process information to provide the services you request, pursue our legitimate interests in administering and securing the guild site, and honor your consent for optional browser features. We publish changes to this policy here with a revised effective date.</p>
</div></article></main>`;
