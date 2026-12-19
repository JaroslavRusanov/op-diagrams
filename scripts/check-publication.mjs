import { execFileSync } from 'node:child_process'

const paths = execFileSync('git', ['ls-files', '--cached', '-z'], { encoding: 'utf8' }).split('\0')
const forbidden = paths.filter(path =>
  path.startsWith('origins/') ||
  path.startsWith('.playwright-mcp/') ||
  path.startsWith('src/operational/') ||
  (path.startsWith('src/scheme/') && path.endsWith('.json')),
)
if (forbidden.length) {
  console.error('Publication blocked: restricted paths remain in the Git index. Stage their removal before publishing.')
  process.exitCode = 1
} else {
  console.log('No restricted paths in the Git index. Review content and publication history separately.')
}
