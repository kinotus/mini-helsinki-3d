import fs from 'node:fs';
import path from 'node:path';

const source = 'assets';
const dest = process.argv[2] || 'dist/assets';
const files = fs.readdirSync(source).filter(file =>
    file === 'style.json' || /^dictionary-.*\.json$/.test(file)
);
const seasonSource = path.join(source, 'seasons');
const seasonFiles = fs.readdirSync(seasonSource).filter(file => /^style-(winter|spring|summer|autumn)\.json$/.test(file));
const seasonDest = path.join(dest, 'seasons');

fs.mkdirSync(dest, {recursive: true});
fs.mkdirSync(seasonDest, {recursive: true});
for (const file of files) {
    fs.copyFileSync(path.join(source, file), path.join(dest, file));
}
for (const file of seasonFiles) {
    fs.copyFileSync(path.join(seasonSource, file), path.join(seasonDest, file));
}

console.log(`Copied ${files.length + seasonFiles.length} asset(s) from ${source} to ${dest}`);
