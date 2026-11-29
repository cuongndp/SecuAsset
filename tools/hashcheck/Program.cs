if (args.Length >= 2 && args[0] == "verify")
{
    var ok = BCrypt.Net.BCrypt.Verify(args[1], args[2]);
    Console.WriteLine(ok ? "MATCH" : "NO MATCH");
    return;
}

var password = args.Length >= 2 && args[0] == "hash" ? args[1] : "SecuAM@2026";
var hash = BCrypt.Net.BCrypt.HashPassword(password);

Console.WriteLine(hash);
Console.WriteLine($"len={hash.Length}");