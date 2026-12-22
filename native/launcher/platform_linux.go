package main
import("fmt";"os";"os/exec")
func configureProcess(command *exec.Cmd){}
func reportError(message string){fmt.Fprintln(os.Stderr,message)}
