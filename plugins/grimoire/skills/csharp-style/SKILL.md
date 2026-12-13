---
name: csharp-style
description: "The operator's C# house style. Use whenever writing or modifying ANY C# code: new services, handlers, helpers, MediatR notifications, models, DI registration, or refactoring existing C#. Signature traits: #region organization, section comments ending in periods, grouped fields with label comments. Trigger on any C# work even when style is not named."
---

# C# Style

Read [references/csharp-style.md](references/csharp-style.md), the full pattern reference, before writing code.

## Precedence

The doctrine's house-style rule under Defaults decides when a repo's own contract overrides this style.

## Method Exemplar

```csharp
public async Task<Widget?> ProcessWidgetAsync(
    WidgetRequest request,
    CancellationToken cancellationToken
)
{
    // Validate Parameters.
    if (request is null) return default;

    // Return Value.
    Widget? widget = default;

    try
    {
        // Get Widget from API.
        widget = await _widgetService.GetWidgetAsync(request.Id, cancellationToken);

        // Apply Defaults.
        widget ??= new();
        widget.ProcessedAt = DateTimeOffset.UtcNow;
    }
    catch (Exception ex)
    {
        Log.Error(ex, "Failure Processing Widget.");
    }

    // Return the Processed Widget.
    return widget;
}
```

## Outlining a large file

To find one thing in a C# file past roughly 1,000 lines, outline it with three greps, each with line numbers:

- Types: `^\s*((public|private|protected|internal|sealed|static|abstract|partial|readonly|file)\s+)*(class|interface|record|struct|enum)\s+\w`
- Members: `^\s*(public|private|protected|internal)\b.*\(`, piped through `grep -vE '^[^(]*= '` and `grep -v '{ get'`
- Regions: `^\s*#region`, taken verbatim

## Antipatterns

- ❌ The null-forgiving operator `!` - use null-conditional and null-coalescing instead
- ❌ Inline SQL text in application code - call the stored procedure with `CommandType.StoredProcedure`, per the doctrine's Defaults
- ❌ Ordering middleware by convenience rather than cost - cheap rejection belongs before expensive work

## Completion Checklist

- [ ] Each major section wrapped in `#region` / `#endregion`; canonical order: Constants → Variables → Constructor → public method-group regions → Private Methods
- [ ] XML `/// <summary>` docs on public members only where they earn their keep
