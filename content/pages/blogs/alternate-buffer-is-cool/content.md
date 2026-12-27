I can't believe it took me this long in [acci-ping]'s life (A TUI for measuring and recoding network latency
(ping)) to finally realise how `vim`, `emacs`, `git log` and many many others don't ruin your terminal
history! It's with **alternate buffer**.

In case you don't know the history of [acci-ping] it's destroyed terminal history since it's first inception
back when it was written in haskell [^1] as completely frivolous side-project. The simplicity of it for me has
always been that spitting out `printf` or `console.log` is enough to write a terminal application that can be
fully featured.

This blog is a public service announcement to use alternate buffers and not make the same mistake I did. First
a bit of background in how to "setup" a terminal for use in an application like [acci-ping], you should
familiarise yourself with "raw mode[^2]" and ANSI control/escape codes[^3] as you don't want line-endings or
other escapes done by your programming language of choice. Once that is setup you can now use alternate
buffers! Here's an absolutely minimal `go` example:

```go
import (
    "os"
    "golang.org/x/term"
)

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
// main application here!
```

And just like that all the strings you write to stdout will now not destroy the history, you can safely use
the clear screen control sequence (`\033[2J`) and not worry about how this will affect the users prompt (PS1).

## [acci-ping] details

In terms how I specifically integrated using the alternate buffer there was a few hacks I had to undo.
[#52](https://github.com/Lexer747/acci-ping/pull/52) and commit:
[37d820aefa](https://github.com/Lexer747/acci-ping/commit/37d820aefa365207e501526bd912073894513db5) are the
source.

* The main application was "clearing the screen" by sending `\033[2J` then a height's worth of new lines. This
  now needed to stop doing that height's worth of new lines as that just scrolled the screen pointlessly.
* I had to specifically change the order in which the go-routines were torn-down as I wanted the terminal
  library to encapsulate all this behaviour itself. Previously it was split with the graphing and main app
  code. This helped the `drawframe` subcommand work better too.
* Correctly `select` on the terminal size updates and the context cancelling this was also potentially causing
  tearing as the program exited.
* Unfortunately an extra `mutex` is needed on `terminal` as we need to guard the exiting and teardown
  sequence, this means every draw call is getting one `mutex` check each time. But it's the only way to ensure
  correctness across a given graph draw.
* There was also a much bigger than this blog post topic about fixing up my lax approach to panicking as a
  crash in a rouge go-routine would leave the terminal in this broken state.
  [fac6fcc96c](https://github.com/Lexer747/acci-ping/commit/fac6fcc96c37c5222532fbdfd74288f07fdb1284)


## Helpful Sources
Sources I used to figure out this stuff:

1. https://learn.microsoft.com/en-us/windows/console/console-virtual-terminal-sequences#alternate-screen-buffer
2. https://invisible-island.net/xterm/ctlseqs/ctlseqs.html#h2-The-Alternate-Screen-Buffer

I list these because the more people who can find and read about this the better! It's really a powerful
standard that I was blissfully unaware of until recently. In-spite of already implementing ANSI escape codes
in [acci-ping].

### Test Approach

The terminal testing in [acci-ping] is already pretty extensive and lent itself well to this alternate buffer
approach. We make a fake terminal and have terminal setup such that it can take in file handles instead of
always using `os.Stdin`/`os.Stdout` thus we can have complete control of the bytes the code is expecting.

Thus letting us write this pretty comprehensive test:

```go
/ TestTerminalAlternateScreen ensures that ctrl-c alone doesn't leave the alternate screen (since something may
// still be drawing) and that only the first cleanup writes anything.
func TestTerminalAlternateScreen(t *testing.T) {
        stdin, stdout, term, _, err := th.NewTestTerminal()
        assert.NilError(t, err)
        ctx, cancelFunc := context.WithCancelCause(t.Context())
        defer cancelFunc(nil)
        cleanup, err := term.StartRaw(ctx, cancelFunc, nil, nil)
        assert.NilError(t, err)
        assert.Equal(t, ansi.EnterAlternateScreen+ansi.HideCursor, stdout.ReadString(t))

        assert.NilError(t, term.ClearScreen(terminal.MoveHome))
        assert.Equal(t, ansi.Clear+ansi.Home, stdout.ReadString(t))

        stdin.WriteCtrlC(t)
        <-ctx.Done()
        assert.ErrorIs(t, context.Cause(ctx), terminal.UserCancelled)
        term.Print("still drawing")
        assert.Equal(t, "still drawing", stdout.ReadString(t))

        cleanup()
        cleanup() // ensure idempotent
        term.Print("summary")
        assert.Equal(t, ansi.ExitAlternateScreen+ansi.ShowCursor+"summary", stdout.ReadString(t))

        // Back on the main screen, clearing must preserve the history by scrolling.
        assert.NilError(t, term.ClearScreen(terminal.MoveHome))
        assert.Equal(t, ansi.EraseInDisplay(ansi.CursorToScreenEnd)+strings.Repeat("\n", 5)+ansi.Home, stdout.ReadString(t))
}
```

<!-- todo tenses -->

<br>

-----

<br>

-----

#### Footnotes

[^1]: PingPlotter as it was called https://github.com/Lexer747/PingPlotter
[^2]: Raw mode is most literally described by https://linux.die.net/man/3/cfmakeraw about half way down in the
    "Raw mode" section. But more plainly it just allows acci-ping to take direct control of the bytes being
    written and read from the standard io.
[^3]: Control codes: https://en.wikipedia.org/wiki/ANSI_escape_code
    https://github.com/Lexer747/acci-ping/blob/main/terminal/ansi/ansi.go

[acci-ping]: https://github.com/Lexer747/acci-ping