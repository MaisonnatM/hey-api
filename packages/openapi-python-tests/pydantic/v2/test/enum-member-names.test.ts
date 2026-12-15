import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { createClient } from '@hey-api/openapi-python';

import { tmpDir } from './constants';
import { createConfigFactory } from './utils';

const outputDir = path.join(tmpDir, 'enum-member-names');

describe('Pydantic enum member names', () => {
  it('generates valid Python identifiers for numeric, empty, and symbolic values', async () => {
    const createConfig = createConfigFactory({ openApiVersion: '3.1.x', outputDir });
    const config = createConfig({
      input: 'python-enum-member-names.json',
      output: 'python-enum-member-names',
    });
    await createClient(config);

    const filePath = path.join(config.output, 'pydantic_gen.py');
    const members = [...fs.readFileSync(filePath, 'utf-8').matchAll(/^ {4}(\S+) = /gm)].map(
      (match) => match[1]!,
    );

    expect(members).toHaveLength(9);
    expect(new Set(members).size).toBe(members.length);
    for (const member of members) {
      expect(member).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
    }

    const values = execFileSync(
      'uv',
      [
        'run',
        '--locked',
        'python',
        '-c',
        'import json, sys; sys.path.insert(0, sys.argv[1]); from pydantic_gen import Magnitude, Reaction; print(json.dumps([m.value for m in Reaction] + [m.value for m in Magnitude], ensure_ascii=False))',
        config.output,
      ],
      { cwd: path.resolve(import.meta.dirname, '../../../..'), encoding: 'utf-8' },
    );
    expect(JSON.parse(values)).toEqual([
      '+1',
      '-1',
      '1-10',
      '',
      '#tag',
      'foo@bar',
      '@',
      '🔥',
      1e21,
    ]);
  }, 30_000);
});
