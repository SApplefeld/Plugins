---
name: sql-style
description: "The operator's T-SQL house style. Use whenever writing or modifying ANY SQL: stored procedures, tables, functions, indexes, install or deployment scripts, or ad-hoc queries. Signature traits: shell-then-ALTER deployment, banner-comment headers, leading commas, tab-aligned columns, leading semicolons, audit-logging CATCH blocks that do not re-throw. Trigger on any SQL work even when style is not named."
---

# T-SQL Style

Read [references/sql-style.md](references/sql-style.md), the detailed pattern reference, before writing code.

## Core Philosophy

1. **Idempotent deployment.** Procedures use shell-then-ALTER, which preserves GRANTs, never `CREATE OR ALTER PROCEDURE`. Functions are dropped and recreated. Tables and indexes guard with IF NOT EXISTS.
3. **Leading commas and semicolons.** A comma starts each continuation line. Statements lead with `;`, save the statement or `BEGIN` that opens an `IF`, `ELSE` or `WHILE` body, since a `;` there ends the outer statement with an empty body. Wrap that body in `BEGIN ... END` and lead inside it, or leave its one statement bare.

## Precedence

The doctrine's Defaults rule governs.

## Deployment Exemplar

`<schema>`, `<schema_owner>` and `usp_AuditError` are placeholders for the project's own schema, owner and error-logging procedure.

```sql
-- CREATE A SHELL PROCEDURE IF NONE EXISTS.
;IF OBJECT_ID('<schema>.usp_DoSomething') IS NULL
  EXEC ('CREATE PROCEDURE <schema>.usp_DoSomething AS RETURN 0;')
GO

-- ALTER THE UPDATED PROCEDURE DEFINITION.
;ALTER PROCEDURE <schema>.usp_DoSomething
(
    /*********************************************************************************************
     PARAMETER NAME		DATATYPE			DEFAULT
    *********************************************************************************************/
     @p_OrderNumber		INT					= NULL
    ,@p_DriverCode		VARCHAR(50)			= NULL
)
WITH EXECUTE AS '<schema_owner>'
AS
BEGIN	-- PROCEDURE
    /* Banner header: SCRIPT / AUTHOR / DATE / VERSION / NOTES - see reference §6. */

    /********************************************************************************************
        SET PROCESSING VARIABLES TO INCREASE SPEED AND DATA ACCESS.
    ********************************************************************************************/
    ;SET NOCOUNT ON
    ;SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED

    ;BEGIN TRY
        /* Describe what this block does. */
        ;SELECT	 [SomeColumn] = T.[SomeColumn]
        FROM	<schema>.SomeTable T
        WHERE	T.[OrderNumber] = @p_OrderNumber
    END TRY
    BEGIN CATCH
        /* Audit and Report Error. */
        ;IF ( OBJECT_ID('<schema>.usp_AuditError') IS NOT NULL )
            EXECUTE <schema>.usp_AuditError @p_ErrorData = @p_OrderNumber
    END CATCH
END
GO
```

## Outlining a large file

In a SQL file past roughly 1,000 lines opened to find one thing, grep the definitions first, with line numbers, using this pattern as written:

`^\s*;?\s*(CREATE|ALTER)(\s+OR\s+ALTER)?(\s+(UNIQUE|CLUSTERED|NONCLUSTERED|SPATIAL|COLUMNSTORE|FULLTEXT|XML))*\s+(PROCEDURE|TABLE|VIEW|FUNCTION|INDEX|TRIGGER|SCHEMA|TYPE)\b`

Take banners second with `grep -n -A 1 -E '^\s*/\*{3,}'`, where a doubled border's second line is the label.

## Antipatterns

- ❌ `RAISERROR` for routine errors - `EXECUTE <schema>.usp_AuditError @p_ErrorData = ...` in CATCH, guarded by an OBJECT_ID check
- ❌ Dynamic SQL built by string concatenation - a privilege-escalation vector inside a `WITH EXECUTE AS` procedure. Where unavoidable, use `sp_executesql` with typed parameters and a justifying comment
- ❌ Skipping `;SET NOCOUNT ON` + `;SET TRANSACTION ISOLATION LEVEL` - both required, paired, at the top: `READ UNCOMMITTED` for Get*, `READ COMMITTED` for writes
- ❌ `GETDATE()` for audit timestamps - `SYSDATETIMEOFFSET()`

## Completion Checklist

- [ ] `WITH EXECUTE AS '<schema_owner>'` on procedures and scalar or multi-statement functions where the codebase impersonates, never on inline TVFs
