import { getCommitInfo, getPullRequestInfo } from '@changesets/get-github-info';

/**
 * @returns {string}
 */
function getRepo() {
  return 'hey-api/hey-api';
}

/**
 * @param {string} repo
 * @param {string} commit
 * @returns {string}
 */
function getCommitLink(repo, commit) {
  return `[\`${commit.slice(0, 7)}\`](https://github.com/${repo}/commit/${commit})`;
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

    const links = await (async () => {
      if (prFromSummary !== undefined) {
        const info = await getPullRequestInfo({ pull: prFromSummary, repo });
        return {
          commit: commitFromSummary
            ? getCommitLink(repo, commitFromSummary)
            : (info?.commit?.markdownLink ?? null),
          pull: info?.pull.markdownLink ?? null,
          user: info?.author?.markdownLink ?? null,
        };
      }
      const commitToFetchFrom = commitFromSummary || changeset.commit;
      if (commitToFetchFrom) {
        const info = await getCommitInfo({ commit: commitToFetchFrom, repo });
        return {
          commit: getCommitLink(repo, commitToFetchFrom),
          pull: info?.pull?.markdownLink ?? null,
          user: info?.author?.markdownLink ?? null,
        };
      }
      return {
        commit: null,
        pull: null,
        user: null,
      };
    })();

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
