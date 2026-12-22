package main

import (
 "fmt"
 "os"
 "os/exec"
 "path/filepath"
 "runtime"
)

func main() {
 executable, err := os.Executable()
 if err != nil { reportError(err.Error()); return }
 root := filepath.Join(filepath.Dir(executable), "app")
 data, err := os.UserConfigDir()
 if err != nil { reportError(err.Error()); return }
 data = filepath.Join(data, "Unsaddled DSH")
 if override := os.Getenv("UNSADDLED_HOME"); override != "" { data = override }
 if err := os.MkdirAll(data, 0700); err != nil { reportError(err.Error()); return }
 node := filepath.Join(root, "vendor", "node", "bin", "node")
 if runtime.GOOS == "windows" { node = filepath.Join(root, "vendor", "node", "node.exe") }
 log, err := os.OpenFile(filepath.Join(data,"launcher.log"),os.O_CREATE|os.O_APPEND|os.O_WRONLY,0600)
 if err != nil { reportError(err.Error()); return }
 defer log.Close()
 child := exec.Command(node,"--expose-internals",filepath.Join(root,"src","main.mjs"))
 child.Dir = root
 child.Env = append(os.Environ(),"UNSADDLED_HOME="+data)
 child.Stdout = log
 child.Stderr = log
 configureProcess(child)
 if err := child.Run(); err != nil { reportError(fmt.Sprintf("Unsaddled DSH could not start. See %s. %v",filepath.Join(data,"launcher.log"),err)) }
}
