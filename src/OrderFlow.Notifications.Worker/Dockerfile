FROM mcr.microsoft.com/dotnet/sdk:10.0-noble AS build
WORKDIR /source
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY src/ ./src/
RUN dotnet restore src/OrderFlow.Notifications.Worker/OrderFlow.Notifications.Worker.csproj --locked-mode
RUN dotnet publish src/OrderFlow.Notifications.Worker/OrderFlow.Notifications.Worker.csproj -c Release --no-restore -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/runtime:10.0-noble AS final
WORKDIR /app
COPY --from=build /app/publish .
USER $APP_UID
HEALTHCHECK --interval=15s --timeout=3s --start-period=30s --retries=3 CMD readiness_file="${Notifications__ReadinessFilePath:-${TMPDIR:-/tmp}/orderflow-notifications.ready}"; test -f "$readiness_file" && test "$(($(date +%s) - $(stat -c %Y "$readiness_file")))" -lt 20 || exit 1
ENTRYPOINT ["dotnet", "OrderFlow.Notifications.Worker.dll"]
