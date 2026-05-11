using CarScanner.Application.Features.VehicleImports.Queries.GetImportJob;
using CarScanner.SharedKernel.CQRS;
using CarScanner.SharedKernel.Primitives;

namespace CarScanner.Application.Features.VehicleImports.Queries.ListImportJobs;

public sealed record ListImportJobsQuery(int Page = 1, int PageSize = 20)
    : IQuery<Result<PagedResult<ImportJobDto>>>;
