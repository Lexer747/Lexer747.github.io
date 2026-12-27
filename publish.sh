#!/bin/bash

./one-shot.sh

mkdir -p ./bin
pushd ../SSG || exit
# -s -w strips the symbol table and debug info, to keep the committed binary small
go build -mod vendor -ldflags="-s -w" -o ../Lexer747.github.io/bin/Lexer747.github.io github.com/Lexer747/SSG || exit
git rev-parse HEAD &> ../Lexer747.github.io/bin/sha.txt
popd || exit

git add ./bin/Lexer747.github.io
git add ./bin/sha.txt
git commit -m "Publishing $(date)"
echo -n "$(date +"%Y-%m-%d")" &> ./published.content

echo "Move the published.content into the correct file"
echo "Commit the update and push to finish the publication"