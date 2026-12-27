# Alternate Buffer IS COOL

I cna't believe it took me this long in [acci-ping]'s life (breif explainer here) to finally reliase how
`vim`, `emacs`, `git log` and many many others don't ruin your terminal history! It's with alternate buffer.

In case you don't know the history of [acci-ping] it's ruined your terminal history since it's first inception
back when it was written in haskell as completely frivolous side-project. The simplicity of it for me has
always been that spitting out `printf` or `console.log` is enough to write a terminal application that can be
fully featured.

This blog is a public service announcement to use alternate buffers and not make the same mistake I did. First
a bit of background in how to "setup" a terminal for use in an application like [acci-ping], you should
familiarise yourself with "raw mode[^?]" as you don't want line-endings or other escapes done by your
programming language of choice. Once that is setup you can now use alternate buffers!

<!-- check the defer order of the below -->
```go
stdinFd := os.Stdin.Fd()
stdout := os.Stdout
oldState, _ := term.MakeRaw(stdinFd)
defer func() { _ = term.Restore(stdinFd, oldState) } () // put the terminal back into normal mode on exit
const CSI = "\033["
// Now turn on the magic:
stdout.Write([]byte(CSI + "?1049h"))
// and hide the cursor
stdout.Write([]byte(CSI + "?25l"))
defer func() { stdout.Write([]byte(CSI + "?1049l" + CSI + "?25h")) } () // put the terminal back to the main buffer
```



<br>

-----

<br>

-----

#### Footnotes


[^?]: Raw mode is most literally described by https://linux.die.net/man/3/cfmakeraw about half way down in the
    "Raw mode" section. But more plainly it just allows acci-ping to take direct control of the bytes being
    written and read from the standard io.

[acci-ping]: https://github.com/Lexer747/acci-ping