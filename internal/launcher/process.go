package launcher

import (
	"bufio"
	"io"
	"os/exec"
	"strings"
	"sync"
	"unicode/utf8"
)

// LaunchResult mirrors the Rust LaunchResult struct.
type LaunchResult struct {
	PID    uint32 `json:"pid"`
	Stdout string `json:"stdout"`
	Stderr string `json:"stderr"`
}

// LaunchWithOutput mirrors process::launch_with_output: it starts the game,
// then drains stdout and stderr until EOF and returns the collected lines.
func LaunchWithOutput(javaPath string, args []string) (LaunchResult, error) {
	cmd := exec.Command(javaPath, args...)

	stdoutPipe, err := cmd.StdoutPipe()
	if err != nil {
		return LaunchResult{}, LaunchFailed(err.Error())
	}
	stderrPipe, err := cmd.StderrPipe()
	if err != nil {
		return LaunchResult{}, LaunchFailed(err.Error())
	}

	if err := cmd.Start(); err != nil {
		return LaunchResult{}, LaunchFailed(err.Error())
	}

	pid := uint32(cmd.Process.Pid)

	var wg sync.WaitGroup
	var stdout, stderr string
	wg.Add(2)
	go func() {
		defer wg.Done()
		stdout = readLines(stdoutPipe)
	}()
	go func() {
		defer wg.Done()
		stderr = readLines(stderrPipe)
	}()
	wg.Wait()
	_ = cmd.Wait()

	return LaunchResult{
		PID:    pid,
		Stdout: stdout,
		Stderr: stderr,
	}, nil
}

// readLines mirrors Rust's BufRead::lines() loop used by the original code:
// strip the line terminator, skip lines that are not valid UTF-8 and join the
// rest with '\n'.
func readLines(reader io.Reader) string {
	buffered := bufio.NewReader(reader)
	var lines []string
	for {
		line, err := buffered.ReadString('\n')
		if len(line) > 0 {
			line = strings.TrimSuffix(line, "\n")
			line = strings.TrimSuffix(line, "\r")
			if utf8.ValidString(line) {
				lines = append(lines, line)
			}
		}
		if err != nil {
			break
		}
	}
	return strings.Join(lines, "\n")
}
