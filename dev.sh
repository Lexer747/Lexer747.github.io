#!/bin/bash

export LEXER747_DEV="1"
export SSG_SKIP_COMPRESSION=1

function init() {
    pushd ../SSG &> /dev/null
    go mod tidy
    go mod vendor -o vendor/
    go build -mod vendor -o ../Lexer747.github.io/Lexer747.github.io github.com/Lexer747/SSG
    popd &> /dev/null
}

function cleanup() {
    rm Lexer747.github.io
    rm -f "$lastBuild" "$lastBuild.next"
}

# The OSRS pages are most of the build time, so skip them when only blogs have changed since the last build.
# Directories are included because deleting a file only changes the directory it was in.
function build() {
    local blogsOnly=""
    if [[ -n $built && -z $(find ./content -path ./content/pages/blogs -prune -o -newer "$lastBuild" -print -quit) ]]; then
        blogsOnly=1
    fi
    # Only kept if the build works, so that a failed build of the OSRS pages is retried by the next one
    touch "$lastBuild.next"
    if SSG_BLOGS_ONLY=$blogsOnly ./Lexer747.github.io; then
        built=1
        mv "$lastBuild.next" "$lastBuild"
    else
        rm "$lastBuild.next"
    fi
}

lastBuild=$(mktemp)
built=""

trap cleanup EXIT

init

build

while inotifywait -e modify,move,create,delete -r ./content/ &> /dev/null; do
    echo "=================================="
    build
done
