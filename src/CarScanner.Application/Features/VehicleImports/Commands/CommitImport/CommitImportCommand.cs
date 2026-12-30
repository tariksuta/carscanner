using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Commands.CommitImport;

public sealed record CommitImportCommand(
    Guid JobId,
    IReadOnlyList<Guid> SelectedItemIds) : ICommand<Result<CommitImportResult>>;

public sealed record CommitImportResult(
    int CommittedCount,
    int FailedCount,
    int RejectedCount,
    string FinalStatus);
