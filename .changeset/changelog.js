import { getCommitInfo, getPullRequestInfo } from '@changesets/get-github-info';

const UPSTREAM_REPO = 'hey-api/hey-api';

/**
 * The repository the release runs in, so commit links in a fork point at the fork.
 *
 * @returns {string}
 */
function getRepo() {
  return process.env.GITHUB_REPOSITORY || UPSTREAM_REPO;
}

/**
 * @param {string} repo
 * @param {string} commit
 * @returns {string}
 */
function getCommitLink(repo, commit) {
  return `[\`${commit.slice(0, 7)}\`](https://github.com/${repo}/commit/${commit})`;
}

/**
 * @param {string} repo
 * @param {number} pull
 * @returns {string}
 */
function getPullLink(repo, pull) {
  return `[#${pull}](https://github.com/${repo}/pull/${pull})`;
}

/** @type {import("@changesets/types").ChangelogFunctions} */
export default {
  getDependencyReleaseLine: async (_, dependenciesUpdated) => {
    if (!dependenciesUpdated.length) {
      return '';
    }

    const list = dependenciesUpdated.map(
      (dependency) => `  - ${dependency.name}@${dependency.newVersion}`,
    );

    return ['### Updated Dependencies:', ...list].join('\n');
  },
  getReleaseLine: async (changeset) => {
    const repo = getRepo();

    /** @type number | undefined */
    let prFromSummary;
    /** @type string | undefined */
    let commitFromSummary;
    /** @type string[] */
    const usersFromSummary = [];

    // Remove PR, commit, author/user lines from summary
    const replacedChangelog = changeset.summary
      .replace(/^\s*(?:pr|pull|pull\s+request):\s*#?(\d+)/im, (_, pr) => {
        const num = Number(pr);
        if (!Number.isNaN(num)) {
          prFromSummary = num;
        }
        return '';
      })
      .replace(/^\s*commit:\s*([^\s]+)/im, (_, commit) => {
        commitFromSummary = commit;
        return '';
      })
      .replace(/^\s*(?:author|user):\s*@?([^\s]+)/gim, (_, user) => {
        usersFromSummary.push(user);
        return '';
      })
      .trim();

    // A commit named in the summary, or the changeset's own commit when no PR is named
    const commit =
      prFromSummary === undefined ? commitFromSummary || changeset.commit : commitFromSummary;
    // `pr:` lines arrive with upstream changesets, so their numbers name upstream pull requests
    const info =
      prFromSummary !== undefined
        ? await getPullRequestInfo({ pull: prFromSummary, repo: UPSTREAM_REPO })
        : commit
          ? await getCommitInfo({ commit, repo })
          : undefined;
    const links = {
      commit: commit ? getCommitLink(repo, commit) : (info?.commit?.markdownLink ?? null),
      pull:
        info?.pull?.markdownLink ??
        (prFromSummary === undefined ? null : getPullLink(UPSTREAM_REPO, prFromSummary)),
      user: info?.author?.markdownLink ?? null,
    };

    const users = usersFromSummary.length
      ? usersFromSummary
          .map((userFromSummary) => `[@${userFromSummary}](https://github.com/${userFromSummary})`)
          .join(', ')
      : links.user;

    const metadata = [
      links.pull === null ? '' : ` (${links.pull})`,
      links.commit === null ? '' : ` (${links.commit})`,
      users === null ? '' : ` by ${users}`,
    ].join('');

    // Split summary into first line and the rest
    const [firstLine, ...rest] = replacedChangelog.split('\n');
    const restSummary = rest.join('\n').trim();

    // No code block conversion: preserve original triple backtick code blocks and indentation
    let releaseLine = `\n- ${firstLine}${metadata}`;
    if (restSummary) {
      releaseLine += '\n\n' + restSummary;
    }
    return releaseLine;
  },
};
