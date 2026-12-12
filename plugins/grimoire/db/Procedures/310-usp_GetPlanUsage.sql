-- CREATE THE PROCEDURE WITH QUOTED_IDENTIFIER ON; PROCEDURES CAPTURE IT AT CREATE TIME.
;SET QUOTED_IDENTIFIER ON
GO

-- CREATE A SHELL PROCEDURE IF NONE EXISTS.
;IF OBJECT_ID('mem.usp_GetPlanUsage', 'P') IS NULL
  EXEC ('CREATE PROCEDURE mem.usp_GetPlanUsage AS RETURN 0;')
GO

-- ALTER THE UPDATED PROCEDURE DEFINITION.
;ALTER PROCEDURE mem.usp_GetPlanUsage
(
	/*********************************************************************************************
	 PARAMETER NAME		DATATYPE		DEFAULT
	*********************************************************************************************/
	 @p_PlanPath		NVARCHAR(400)	= NULL
)
AS
BEGIN	-- PROCEDURE

	/********************************************************************************************
	*********************************************************************************************
		SCRIPT:		mem.usp_GetPlanUsage
		AUTHOR:		Scott Applefeld
		DATE:		December 12th, 2026
		VERSION:	v1.0
	*********************************************************************************************
		NOTES:		v1.0 - 12/12/2026 - SCOTT APPLEFELD
							One plan's token use by persona and model: the metered
							turns of every sandbox whose plan path equals
							@p_PlanPath, summed by persona and model, so each model's
							sums can be priced at its own rate. A NULL or empty
							@p_PlanPath matches no turn and returns the empty array.

							It filters on no sandbox, since a plan's turns run on
							every machine that worked on it, and it returns counts,
							the names they are grouped by and the first and last end
							times, and no other field of any turn. A count the engine
							reported none for adds nothing to its sum. Turns with
							no model form their own objects with model null, so
							the caller can count them.

							Returns one row, one column [Json], a JSON array of
							{persona, model, turns, inputTokens, outputTokens,
							cacheReadTokens, cacheCreationTokens, firstEnded,
							lastEnded}, in persona and model order. The two end
							times are in UTC.
	*********************************************************************************************
	********************************************************************************************/

	/********************************************************************************************
		SET PROCESSING VARIABLES TO INCREASE SPEED AND DATA ACCESS.
	********************************************************************************************/
	;SET NOCOUNT ON
	;SET TRANSACTION ISOLATION LEVEL READ UNCOMMITTED

	/********************************************************************************************
		DECLARE VARIABLES FOR PROCESSING.
	********************************************************************************************/
	;DECLARE @PlanPath			NVARCHAR(400)	= NULLIF(@p_PlanPath, N'')

	/********************************************************************************************
		SUM THE PLAN'S TURNS AND RETURN THEM.
	********************************************************************************************/
	;BEGIN TRY
		/****************************************************************************************
			DATASET 1: THE SUMS
		****************************************************************************************/
		;SELECT	[Json] = COALESCE((
			SELECT	 [persona]				= T.[Persona]
					,[model]				= T.[Model]
					,[turns]				= COUNT(*)
					,[inputTokens]			= SUM(COALESCE(T.[InputTokens], 0))
					,[outputTokens]			= SUM(COALESCE(T.[OutputTokens], 0))
					,[cacheReadTokens]		= SUM(COALESCE(T.[CacheReadTokens], 0))
					,[cacheCreationTokens]	= SUM(COALESCE(T.[CacheCreationTokens], 0))
					,[firstEnded]			= SWITCHOFFSET(MIN(T.[EndedDt]), '+00:00')
					,[lastEnded]			= SWITCHOFFSET(MAX(T.[EndedDt]), '+00:00')
			FROM	mem.TurnMeter T
			WHERE	T.[PlanPath] = @PlanPath
			GROUP BY T.[Persona], T.[Model]
			ORDER BY T.[Persona], T.[Model]
			FOR JSON PATH, INCLUDE_NULL_VALUES	), N'[]')
	END TRY
	BEGIN CATCH
		/* Re-Raise so the Caller Never Reads an Empty Plan From a Failed Read. */
		;THROW
	END CATCH
END
GO
