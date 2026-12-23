Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
exe = fso.GetParentFolderName(WScript.ScriptFullName) & "\node_modules\electron\dist\electron.exe"
app = fso.GetParentFolderName(WScript.ScriptFullName)
sh.Run """" & exe & """ """ & app & """", 1, False
