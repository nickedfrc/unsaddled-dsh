package main
import("os/exec";"syscall";"unsafe")
func configureProcess(command *exec.Cmd){command.SysProcAttr=&syscall.SysProcAttr{HideWindow:true}}
func reportError(message string){title,_:=syscall.UTF16PtrFromString("Unsaddled DSH");text,_:=syscall.UTF16PtrFromString(message);dll:=syscall.NewLazyDLL("user32.dll");dll.NewProc("MessageBoxW").Call(0,uintptr(unsafe.Pointer(text)),uintptr(unsafe.Pointer(title)),0x10)}
